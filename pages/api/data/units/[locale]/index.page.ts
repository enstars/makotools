import { NextApiRequest, NextApiResponse } from "next";

import { z } from "zod";
import { getLocalizedDataArray } from "services/data";
import { APIError } from "services/makotools/errors";
import { GameUnit } from "types/game";

const UnitQueryParams = z.object({
	locale: z.enum(["jp", "cn", "en", "kr", "tw"]),
});

type IUnitQueryParams = z.infer<typeof UnitQueryParams>;

export default async function handler(
	req: NextApiRequest,
	res: NextApiResponse<GameUnit[] | { error: Error }>,
) {
	try {
		if (req.method?.toLowerCase() !== "get") {
			throw new Error("Route only accepts GET requests");
		}

		const queryParams = req.query as unknown as IUnitQueryParams;

		UnitQueryParams.parse(queryParams);

		const { locale } = queryParams;

		const unitsQuery: any = await getLocalizedDataArray<GameUnit>(
			"units",
			locale,
			"id",
		);

		if (unitsQuery.status !== "success") {
			throw new APIError("Could not fetch units from source", 500);
		}

		const units = unitsQuery.data;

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
