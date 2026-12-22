
import { randomUUID } from "crypto";

import Event from "../../models/Event/Event.js";
import YearSet from "../../models/YearSet/yearSet.js";
import cloudinary from "../../config/cloudinary.js";

import { createAuditLog } from "../auditLog.service.js";

/* -------------------------------------------------------
   CONSTANTS
------------------------------------------------------- */

const RESOURCE_TYPES = [
  "agenda",
  "minutes",
  "recording",
  "other",
];

const RESOURCE_FOLDER = "mogsosa/events/resources";
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const ALLOWED_FILE_TYPES = {
  // Images
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/heic": "heic",
  "image/heif": "heif",

  // Documents
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
    "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "pptx",
};

/* -------------------------------------------------------
   HELPERS
------------------------------------------------------- */

const getRoles = (user) =>
  Array.isArray(user?.roles) ? user.roles : [];

const getAccessLevel = (user) => {
  const roles = getRoles(user);

  const isPro = roles.includes("pro");
  const isExecutive = roles.includes("executive");

  return {
    isPro,
    isExecutive,
    isYearSetLeader: roles.includes("yearSetLeader"),
    isPrivileged: isPro || isExecutive,
  };
};

const validateUser = (user) => {
  if (!user?._id) {
    throw new Error("Authentication is required.");
  }
};

const validateResourceType = (type) => {
  if (!RESOURCE_TYPES.includes(type)) {
    throw new Error("Invalid event resource type.");
  }
};

const validateTitle = (title) => {
  if (typeof title !== "string" || !title.trim()) {
    throw new Error("Resource title is required.");
  }

  if (title.trim().length > 200) {
    throw new Error("Resource title cannot exceed 200 characters.");
  }

  return title.trim();
};

const validateDescription = (description = "") => {
  if (typeof description !== "string") {
    throw new Error("Resource description must be text.");
  }

  return description.trim();
};

const validateExternalUrl = (value) => {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error("A resource URL is required.");
  }

  try {
    const parsed = new URL(value.trim());

    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error();
    }

    return parsed.toString();
  } catch {
    throw new Error("Please provide a valid HTTP or HTTPS URL.");
  }
};

const getResourceApproval = (user) => {
  const { isPrivileged } = getAccessLevel(user);

  if (isPrivileged) {
    return {
      status: "approved",
      reviewedBy: user._id,
      reviewedAt: new Date(),
      reviewNote: "",
    };
  }

  return {
    status: "pending_review",
    reviewedBy: null,
    reviewedAt: null,
    reviewNote: "",
  };
};

/* -------------------------------------------------------
   EVENT ACCESS
------------------------------------------------------- */

const findEventForResourceManagement = async (
  user,
  eventId
) => {
  validateUser(user);

  if (!eventId) {
    throw new Error("Event ID is required.");
  }

  const event = await Event.findById(eventId);

  if (!event) {
    throw new Error("Event not found.");
  }

  const { isPrivileged, isYearSetLeader } =
    getAccessLevel(user);

  if (isPrivileged) {
    return event;
  }

  if (!isYearSetLeader) {
    throw new Error(
      "You are not authorised to manage event resources."
    );
  }

  if (event.audience !== "class_set") {
    throw new Error(
      "You can only manage resources for your assigned Class Set events."
    );
  }

  if (!user.yearSetId) {
    throw new Error(
      "Your assigned Class Set could not be found."
    );
  }

  const assignedYearSet = await YearSet.findOne({
    _id: user.yearSetId,
    leaders: user._id,
  }).select("_id");

  if (!assignedYearSet) {
    throw new Error(
      "You are not an authorised leader of your assigned Class Set."
    );
  }

  const belongsToAssignedSet = event.yearSetIds.some(
    (id) => String(id) === String(user.yearSetId)
  );

  if (!belongsToAssignedSet) {
    throw new Error(
      "You can only manage resources for events belonging to your assigned Class Set."
    );
  }

  return event;
};

/* -------------------------------------------------------
   RESOURCE LOOKUP
------------------------------------------------------- */

const findEventResource = (event, resourceId) => {
  if (!resourceId) {
    throw new Error("Resource ID is required.");
  }

  const resource = event.resources.id(resourceId);

  if (!resource) {
    throw new Error("Event resource not found.");
  }

  return resource;
};

/* -------------------------------------------------------
   CLOUDINARY HELPERS
------------------------------------------------------- */

const uploadFileToCloudinary = async (file) => {
  if (!file) {
    throw new Error("Please select a file.");
  }

  const extension = ALLOWED_FILE_TYPES[file.mimetype];

  if (!extension) {
    throw new Error("This file type is not supported.");
  }

  if (!file.buffer) {
    throw new Error("Invalid uploaded file.");
  }

  const fileSize = file.size || file.buffer.length;

  if (fileSize > MAX_FILE_SIZE) {
    throw new Error("File size cannot exceed 10MB.");
  }

  const isImage = file.mimetype.startsWith("image/");
  const resourceType = isImage ? "image" : "raw";

  const fileName = `event_resource_${randomUUID()}`;

  const publicId = isImage
    ? fileName
    : `${fileName}.${extension}`;

  const options = {
    folder: RESOURCE_FOLDER,
    public_id: publicId,
    resource_type: resourceType,
    access_mode: "public",
  };

  try {
    const result = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        options,
        (error, uploadedResult) => {
          if (error) {
            return reject(error);
          }

          resolve(uploadedResult);
        }
      );

      uploadStream.end(file.buffer);
    });

    if (!result?.secure_url || !result?.public_id) {
      throw new Error(
        "Cloudinary did not return a valid upload."
      );
    }

    return {
      url: result.secure_url,
      publicId: result.public_id,
      mimeType: file.mimetype,
      size: fileSize,
    };
  } catch (error) {
    const message = error.message || "";

    if (
      error.http_code === 413 ||
      /file size.*large|too large/i.test(message)
    ) {
      throw new Error(
        "This file exceeds Cloudinary's upload limit. Please use a smaller file."
      );
    }

    throw new Error(
      message || "Unable to upload file to Cloudinary."
    );
  }
};

const deleteCloudinaryFile = async (
  publicId,
  mimeType
) => {
  if (!publicId) return;

  const resourceType = mimeType?.startsWith("image/")
    ? "image"
    : "raw";

  const result = await cloudinary.uploader.destroy(
    publicId,
    { resource_type: resourceType }
  );

  if (!["ok", "not found"].includes(result?.result)) {
    throw new Error("Unable to delete the stored resource file.");
  }
};

const cleanupUploadedFile = async (file) => {
  if (!file?.publicId) return;

  try {
    await deleteCloudinaryFile(file.publicId, file.mimeType);
  } catch (error) {
    console.error("Cloudinary cleanup failed:", error.message);
  }
};

const cleanupOldResource = async (resource) => {
  if (!resource?.publicId) return;

  try {
    await deleteCloudinaryFile(
      resource.publicId,
      resource.mimeType
    );
  } catch (error) {
    console.error(
      "Old event resource cleanup failed:",
      error.message
    );
  }
};

/* -------------------------------------------------------
   ADD FILE RESOURCE
------------------------------------------------------- */

export const uploadEventResource = async (
  user,
  eventId,
  payload,
  file,
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const title = validateTitle(payload?.title);
  const type = payload?.type;

  validateResourceType(type);

  if (type === "recording") {
    throw new Error(
      "Please add recordings using an external video link."
    );
  }

  const description = validateDescription(payload?.description);

  const uploadedFile = await uploadFileToCloudinary(file);
  const approval = getResourceApproval(user);

  const resource = {
    title,
    type,
    sourceType: "file",
    url: uploadedFile.url,
    publicId: uploadedFile.publicId,
    mimeType: uploadedFile.mimeType,
    size: uploadedFile.size,
    description,
    ...approval,
    uploadedBy: user._id,
    uploadedAt: new Date(),
  };

  event.resources.push(resource);

  try {
    await event.save();
  } catch (error) {
    await cleanupUploadedFile(uploadedFile);
    throw error;
  }

  const savedResource = event.resources[
    event.resources.length - 1
  ];

  await createAuditLog({
    actor: user._id,
    action: "event_resource_uploaded",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: savedResource._id,
      resourceTitle: title,
      resourceType: type,
      sourceType: "file",
      status: savedResource.status,
    },
  });

  return { event, resource: savedResource };
};

/* -------------------------------------------------------
   ADD EXTERNAL RESOURCE LINK
------------------------------------------------------- */

export const addEventResourceLink = async (
  user,
  eventId,
  payload,
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const title = validateTitle(payload?.title);
  const type = payload?.type;

  validateResourceType(type);

  const url = validateExternalUrl(payload?.url);
  const description = validateDescription(payload?.description);
  const approval = getResourceApproval(user);

  const resource = {
    title,
    type,
    sourceType: "external_link",
    url,
    publicId: null,
    mimeType: null,
    size: 0,
    description,
    ...approval,
    uploadedBy: user._id,
    uploadedAt: new Date(),
  };

  event.resources.push(resource);

  await event.save();

  const savedResource = event.resources[
    event.resources.length - 1
  ];

  await createAuditLog({
    actor: user._id,
    action: "event_resource_link_added",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: savedResource._id,
      resourceTitle: title,
      resourceType: type,
      sourceType: "external_link",
      status: savedResource.status,
    },
  });

  return { event, resource: savedResource };
};

/* -------------------------------------------------------
   UPDATE RESOURCE DETAILS
------------------------------------------------------- */

export const updateEventResource = async (
  user,
  eventId,
  resourceId,
  payload,
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const resource = findEventResource(event, resourceId);

  if (payload?.title !== undefined) {
    resource.title = validateTitle(payload.title);
  }

  if (payload?.description !== undefined) {
    resource.description = validateDescription(
      payload.description
    );
  }

  const approval = getResourceApproval(user);

  resource.status = approval.status;
  resource.reviewedBy = approval.reviewedBy;
  resource.reviewedAt = approval.reviewedAt;
  resource.reviewNote = approval.reviewNote;

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_resource_updated",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: resource._id,
      resourceTitle: resource.title,
      status: resource.status,
    },
  });

  return { event, resource };
};

/* -------------------------------------------------------
   REPLACE FILE RESOURCE
------------------------------------------------------- */

export const replaceEventResourceFile = async (
  user,
  eventId,
  resourceId,
  file,
  payload = {},
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const resource = findEventResource(event, resourceId);

  if (resource.sourceType !== "file") {
    throw new Error("This resource is not a stored file.");
  }

  if (resource.type === "recording") {
    throw new Error(
      "Recordings must use external video links."
    );
  }

  const title =
    payload.title !== undefined
      ? validateTitle(payload.title)
      : resource.title;

  const description =
    payload.description !== undefined
      ? validateDescription(payload.description)
      : resource.description;

  const uploadedFile = await uploadFileToCloudinary(file);

  const oldFile = {
    publicId: resource.publicId,
    mimeType: resource.mimeType,
  };

  const approval = getResourceApproval(user);

  resource.title = title;
  resource.description = description;
  resource.url = uploadedFile.url;
  resource.publicId = uploadedFile.publicId;
  resource.mimeType = uploadedFile.mimeType;
  resource.size = uploadedFile.size;

  resource.status = approval.status;
  resource.reviewedBy = approval.reviewedBy;
  resource.reviewedAt = approval.reviewedAt;
  resource.reviewNote = approval.reviewNote;

  resource.uploadedBy = user._id;
  resource.uploadedAt = new Date();

  try {
    await event.save();
  } catch (error) {
    await cleanupUploadedFile(uploadedFile);
    throw error;
  }

  await cleanupOldResource(oldFile);

  await createAuditLog({
    actor: user._id,
    action: "event_resource_replaced",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: resource._id,
      resourceTitle: resource.title,
      status: resource.status,
    },
  });

  return { event, resource };
};

/* -------------------------------------------------------
   REPLACE EXTERNAL RESOURCE LINK
------------------------------------------------------- */

export const replaceEventResourceLink = async (
  user,
  eventId,
  resourceId,
  payload,
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const resource = findEventResource(event, resourceId);

  if (resource.sourceType !== "external_link") {
    throw new Error("This resource is not an external link.");
  }

  const url = validateExternalUrl(payload?.url);

  const title =
    payload.title !== undefined
      ? validateTitle(payload.title)
      : resource.title;

  const description =
    payload.description !== undefined
      ? validateDescription(payload.description)
      : resource.description;

  const approval = getResourceApproval(user);

  resource.url = url;
  resource.title = title;
  resource.description = description;

  resource.status = approval.status;
  resource.reviewedBy = approval.reviewedBy;
  resource.reviewedAt = approval.reviewedAt;
  resource.reviewNote = approval.reviewNote;

  resource.uploadedBy = user._id;
  resource.uploadedAt = new Date();

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_resource_link_replaced",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: resource._id,
      resourceTitle: resource.title,
      status: resource.status,
    },
  });

  return { event, resource };
};

/* -------------------------------------------------------
   REVIEW ACCESS
------------------------------------------------------- */

const verifyResourceReviewAccess = (user) => {
  validateUser(user);

  const { isPrivileged } = getAccessLevel(user);

  if (!isPrivileged) {
    throw new Error(
      "Only PRO and Executive members can review event resources."
    );
  }
};

/* -------------------------------------------------------
   APPROVE RESOURCE
------------------------------------------------------- */

export const approveEventResource = async (
  user,
  eventId,
  resourceId,
  req = null
) => {
  verifyResourceReviewAccess(user);

  const event = await Event.findById(eventId);

  if (!event) {
    throw new Error("Event not found.");
  }

  const resource = findEventResource(event, resourceId);

  if (resource.status !== "pending_review") {
    throw new Error("This resource is not awaiting review.");
  }

  resource.status = "approved";
  resource.reviewedBy = user._id;
  resource.reviewedAt = new Date();
  resource.reviewNote = "";

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_resource_approved",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: resource._id,
      resourceTitle: resource.title,
    },
  });

  return { event, resource };
};

/* -------------------------------------------------------
   REJECT RESOURCE
------------------------------------------------------- */

export const rejectEventResource = async (
  user,
  eventId,
  resourceId,
  reviewNote = "",
  req = null
) => {
  verifyResourceReviewAccess(user);

  if (typeof reviewNote !== "string") {
    throw new Error("Review note must be text.");
  }

  const event = await Event.findById(eventId);

  if (!event) {
    throw new Error("Event not found.");
  }

  const resource = findEventResource(event, resourceId);

  if (resource.status !== "pending_review") {
    throw new Error("This resource is not awaiting review.");
  }

  resource.status = "rejected";
  resource.reviewedBy = user._id;
  resource.reviewedAt = new Date();
  resource.reviewNote = reviewNote.trim();

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_resource_rejected",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      resourceId: resource._id,
      resourceTitle: resource.title,
      reviewNote: reviewNote.trim(),
    },
  });

  return { event, resource };
};

/* -------------------------------------------------------
   DELETE RESOURCE
------------------------------------------------------- */

export const deleteEventResource = async (
  user,
  eventId,
  resourceId,
  req = null
) => {
  const event = await findEventForResourceManagement(
    user,
    eventId
  );

  const resource = findEventResource(event, resourceId);

  const resourceDetails = {
    resourceId: resource._id,
    resourceTitle: resource.title,
    resourceType: resource.type,
    publicId: resource.publicId,
    mimeType: resource.mimeType,
  };

  resource.deleteOne();

  await event.save();

  await cleanupOldResource(resourceDetails);

  await createAuditLog({
    actor: user._id,
    action: "event_resource_deleted",
    resource: "Event",
    resourceId: event._id,
    req,
    details: {
      eventTitle: event.title,
      ...resourceDetails,
    },
  });

  return event;
};
