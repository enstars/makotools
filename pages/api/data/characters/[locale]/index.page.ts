import { NextApiRequest, NextApiResponse } from "next";

import { z } from "zod";
import { getLocalizedDataArray } from "services/data";
import { APIError } from "services/makotools/errors";
import { GameCharacter, GameUnit } from "types/game";

const CharaQueryParams = z.object({
	locale: z.enum(["jp", "cn", "en", "kr", "tw"]),
});

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse<GameCharacter[] | { error: Error }>,
) {
	try {
		if (req.method?.toLowerCase() !== "get") {
			throw new Error("Route only accepts GET requests");
		}

		const queryParams = CharaQueryParams.parse(req.query);

		const { locale } = queryParams;

		const charasQuery = await getLocalizedDataArray<GameCharacter>(
			"characters",
			locale,
			"character_id",
		);

		if (charasQuery.status !== "success") {
			throw new APIError("Could not fetch units from source", 500);
		}

		const units = charasQuery.data;

		res.status(200).send(units);
	} catch (error) {
		if (error.name === "APIError") {
			res.status((error as APIError).statusCode).send({ error });
		} else if (error.name === "ZodError") {
			res.status(400).send({ error });
		} else {
			res.status(500).send({ error });
		}
	}
}
