import { NextApiRequest, NextApiResponse } from "next";
import { getLocalizedDataArray } from "services/data";
import { APIError } from "services/makotools/errors";
import { Event, GameCard } from "types/game";
import { GameRegion } from "types/makotools";
import { z } from "zod";

/*
  Query params:
  - startDate
  - endDate
  - characters (ids)
  - units (ids)
  - sortBy (id | date)
  - sortDirection
*/

const EventQueryParams = z
	.object({
		locale: z.string(),
		startDate: z.string().optional(),
		endDate: z.string().optional(),
		characters: z
			.union([z.string(), z.array(z.string())])
			.optional()
			.transform((v) =>
				v === undefined ? undefined : Array.isArray(v) ? v : [v],
			),
		units: z
			.union([z.string(), z.array(z.string())])
			.optional()
			.transform((v) =>
				v === undefined ? undefined : Array.isArray(v) ? v : [v],
			),
		sortBy: z.enum(["id", "date"]).optional(),
		sortDirection: z.enum(["asc", "desc"]).optional(),
		type: z
			.union([
				z.enum(["song", "tour", "shuffle", "special", "spotlight", "merge"]),
				z.array(
					z.enum(["song", "tour", "shuffle", "special", "spotlight", "merge"]),
				),
			])
			.optional()
			.transform((v) =>
				v === undefined ? undefined : Array.isArray(v) ? v : [v],
			),
		pagination: z.string().optional(),
		searchQuery: z.string().optional(),
	})
	.strict();

const GameRegionValidation = z.enum(["jp", "en", "kr", "cn", "tw"]);

const MAX_EVENTS = 10;

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse,
) {
	try {
		if (req.method?.toLowerCase() === "get") {
			const queryParams = EventQueryParams.parse(req.query);

			const locale: GameRegion = req.query.locale as GameRegion;

			GameRegionValidation.parse(locale);

			const eventsQuery: any = await getLocalizedDataArray<Event>(
				"events",
				locale,
				"event_id",
			);

			if (eventsQuery.status !== "success") {
				throw new APIError("Could not fetch events data", 500);
			}

			const eventsData = eventsQuery.data as Event[];

			let filteredEventsData = eventsData;

			if (queryParams.type) {
				const eventTypeSet = new Set([...queryParams.type]);
				filteredEventsData = filteredEventsData.filter((event) =>
					eventTypeSet.has(event.type),
				);
			}

			if (queryParams.units) {
				const eventUnitsSet = new Set([...queryParams.units].map(Number));
				filteredEventsData = filteredEventsData.filter((event) => {
					return event.unit_id?.some((unitId) => eventUnitsSet.has(unitId));
				});
			}

			if (queryParams.characters) {
				const eventCharasSet = new Set([...queryParams.characters].map(Number));

				const cardsQuery = await getLocalizedDataArray<GameCard>(
					"cards",
					locale,
					"id",
				);

				if (cardsQuery.status !== "success") {
					throw new APIError("Could not fetch cards", 500);
				}

				const cards = cardsQuery.data;

				filteredEventsData = filteredEventsData.filter((event) => {
					return event.cards.some((card) => {
						const correspondingCard = cards.find((c) => c.id === card);
						if (!correspondingCard) return false;
						return eventCharasSet.has(correspondingCard?.character_id);
					});
				});
			}

			if (
				queryParams.pagination !== undefined &&
				queryParams.pagination !== null
			) {
				const pagination = parseInt(queryParams.pagination);
				const minIndex = pagination * MAX_EVENTS;
				const maxIndex = minIndex + MAX_EVENTS;
				const dataToSend = filteredEventsData.slice(minIndex, maxIndex);
				res.status(200).json(dataToSend);
				return;
			}

			res.status(200).json(filteredEventsData);
		} else {
			throw new APIError("Route only accepts GET requests", 400);
		}
	} catch (error) {
		console.error(error.name, error.message);
		if (error.name === "APIError") {
			res.status((error as APIError).statusCode).send({ error: error.message });
		} else if (error.name === "ZodError") {
			res.status(400).send({ error: error.issues });
		} else {
			res.status(500).send({ error: error.message ?? "Unknown error" });
		}
	}
}
