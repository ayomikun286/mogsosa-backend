
import Event from "../../models/Event/Event.js";
import EventRegistration from "../../models/Event/EventRegistration.js";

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

// Add registration statistics to a collection of events.
const addRegistrationStats = async (events) => {
    if (!events.length) return events;

    const eventIds = events.map((event) => event._id);

    const registrationCounts = await EventRegistration.aggregate([
        {
            $match: {
                event: { $in: eventIds },
                status: "registered",
            },
        },
        {
            $group: {
                _id: "$event",
                registered: { $sum: 1 },
            },
        },
    ]);

    const countMap = new Map(
        registrationCounts.map((item) => [
            item._id.toString(),
            item.registered,
        ])
    );

    return events.map((event) => {
        const registered = countMap.get(event._id.toString()) || 0;
        const capacity = event.capacity ?? null;

        return {
            ...filterApprovedResources(event),
            registrationStats: {
                capacity,
                registered,
                remaining:
                    capacity !== null
                        ? Math.max(0, capacity - registered)
                        : null,
                isFull:
                    capacity !== null && registered >= capacity,
            },
        };
    });
};

// Add registration statistics to one event.
const addSingleEventRegistrationStats = async (event) => {
    if (!event) return event;

    const registered = await EventRegistration.countDocuments({
        event: event._id,
        status: "registered",
    });

    const capacity = event.capacity ?? null;

    return {
        ...filterApprovedResources(event),
        registrationStats: {
            capacity,
            registered,
            remaining:
                capacity !== null
                    ? Math.max(0, capacity - registered)
                    : null,
            isFull:
                capacity !== null && registered >= capacity,
        },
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
        events: await addRegistrationStats(events),
        total,
        page: currentPage,
        limit: perPage,
        totalPages: Math.ceil(total / perPage),
    };
};

// ============================= PUBLIC WEBSITE =============================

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

    return addSingleEventRegistrationStats(event);
};

// ============================= MEMBERS' PORTAL =============================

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

    return addSingleEventRegistrationStats(event);
};
