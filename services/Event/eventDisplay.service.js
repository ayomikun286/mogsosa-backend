
import Event from "../../models/Event/Event.js";

import {
    getPublicEventQuery,
    getMemberEventQuery,
} from "./eventAccess.service.js";

// Keep only approved resources in display responses.
const filterApprovedResources = (event) => {
    if (!event) return event;

    return {
        ...event,
        resources: (event.resources || []).filter(
            (resource) => resource.status === "approved"
        ),
    };
};

// Escape user input before using it in a regular expression.
const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Shared listing function.
const getEvents = async (baseQuery, filters = {}) => {
    const {
        page = 1,
        limit = 12,
        search = "",
        eventType,
        format,
    } = filters;

    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(50, Math.max(1, Number(limit) || 12));

    const query = { ...baseQuery };

    if (search.trim()) {
        const searchRegex = new RegExp(
            escapeRegex(search.trim()),
            "i"
        );

        query.$and = [
            ...(query.$and || []),
            {
                $or: [
                    { title: searchRegex },
                    { subtitle: searchRegex },
                    { description: searchRegex },
                ],
            },
        ];
    }

    if (eventType) query.eventType = eventType;
    if (format) query.format = format;

    const [events, total] = await Promise.all([
        Event.find(query)
            .sort({ startAt: 1 })
            .skip((currentPage - 1) * perPage)
            .limit(perPage)
            .lean(),

        Event.countDocuments(query),
    ]);

    return {
        events: events.map(filterApprovedResources),
        total,
        page: currentPage,
        limit: perPage,
        totalPages: Math.ceil(total / perPage),
    };
};
// =============================================================================//




// ============================= PUBLIC WEBSITE===================================================//
// PUBLIC WEBSITE
export const getPublicEvents = async (filters = {}) => {
    return getEvents(getPublicEventQuery(), filters);
};

export const getPublicEventBySlug = async (slug) => {
    const event = await Event.findOne({
        ...getPublicEventQuery(),
        slug,
    }).lean();

    if (!event) {
        throw new Error("Event not found.");
    }

    return filterApprovedResources(event);
};
// ==========================================================================//




// ================  MEMBERS' PORTAL ===================================================================//
// MEMBERS' PORTAL
export const getMemberEvents = async (user, filters = {}) => {
    const audienceQuery = getMemberEventQuery(user);

    return getEvents(audienceQuery, filters);
};

export const getMemberEventBySlug = async (user, slug) => {
    const audienceQuery = getMemberEventQuery(user);

    const event = await Event.findOne({
        ...audienceQuery,
        slug,
    }).lean();

    if (!event) {
        throw new Error("Event not found.");
    }

    return filterApprovedResources(event);
};
// ===========================================================================================//