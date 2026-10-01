/** biome-ignore-all lint/suspicious/noArrayIndexKey: <explanation> */
import {
	ActionIcon,
	Box,
	Center,
	Chip,
	Container,
	Group,
	Input,
	Loader,
	MultiSelect,
	Progress,
	SegmentedControl,
	Select,
	Skeleton,
	Stack,
	Text,
	Tooltip,
	useMantineTheme,
} from "@mantine/core";
import {
	IconArrowsSort,
	IconLayoutList,
	IconList,
	IconSortAscending,
	IconSortDescending,
} from "@tabler/icons-react";
import { Fragment, useCallback, useMemo, useState } from "react";
import dayjs from "dayjs";
import { useLocalStorage } from "@mantine/hooks";
import useTranslation from "next-translate/useTranslation";

import EventCard from "./components/EventCard";

import { getLayout } from "components/Layout";
import PageTitle from "components/sections/PageTitle";
import { getAssetURL, getLocalizedDataArray } from "services/data";
import getServerSideUser from "services/firebase/getServerSideUser";
import {
	GameCard,
	GameCharacter,
	Event,
	GameUnit,
	GameRegion,
} from "types/game";
import { QuerySuccess } from "types/makotools";
import useFSSList from "services/makotools/search";
import useUser from "services/firebase/user";
import SearchOptions from "components/core/SearchOptions";
import { gameRegions } from "pages/settings/content/Region";
import { SelectItemForwardRef } from "pages/settings/shared/SelectSetting";
import ResponsiveGrid from "components/core/ResponsiveGrid";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import axios from "axios";
import InfiniteScroll from "react-infinite-scroll-component";

const defaultView = {
	filters: {
		units: [] as number[],
		characters: [] as number[],
		types: [] as string[],
	},
	search: "",
	sort: {
		type: "id",
		ascending: true,
	},
};

function Page() {
	const { t } = useTranslation("events");
	const { userDB } = useUser();
	const locale = userDB?.setting__game_region;
	const theme = useMantineTheme();

	const [searchQuery, setSearchQuery] = useState("");
	const [isAscending, setIsAscending] = useState(true);
	const [sortBy, setSortBy] = useState<string>("id");
	const [characterFilter, setCharacterFilter] = useState<number[]>([]);
	const [unitFilter, setUnitFilter] = useState<number[]>([]);
	const [eventTypeFilter, setEventTypeFilter] = useState<string[]>([]);

	const resetFilters = useCallback(() => {
		setSearchQuery("");
		setIsAscending(true);
		setSortBy("id");
	}, []);

	const {
		data: units,
		isPending: areUnitsPending,
		error: unitsError,
	} = useQuery({
		queryKey: ["units"],
		queryFn: async () => {
			const response = await axios.get(`/api/data/units/${locale ?? "en"}`);
			return response.data as GameUnit[];
		},
	});

	const {
		data: characters,
		isPending: areCharactersPending,
		error: charactersError,
	} = useQuery({
		queryKey: ["characters"],
		queryFn: async () => {
			const response = await axios.get(
				`/api/data/characters/${locale ?? "en"}`,
			);
			return response.data as GameCharacter[];
		},
	});

	const {
		data: eventsData,
		isPending: areEventsPending,
		hasNextPage,
		fetchNextPage,
	} = useInfiniteQuery({
		queryKey: [
			"events",
			locale,
			searchQuery,
			characterFilter,
			unitFilter,
			eventTypeFilter,
			sortBy,
			isAscending,
		],
		queryFn: async ({ pageParam }) => {
			const response = await axios.get(`/api/data/events/${locale ?? "en"}`, {
				params: {
					pagination: pageParam,
					searchQuery: !searchQuery.length ? undefined : searchQuery,
					characters: characterFilter,
					units: unitFilter,
					type: eventTypeFilter,
					sortBy,
					sortDirection: isAscending ? "asc" : "desc",
				},
				paramsSerializer: { indexes: null },
			});
			const data: Event[] = response.data as Event[];

			// preload images
			for (const event of data) {
				const pngImage = new Image();
				const webpImage = new Image();
				pngImage.src = getAssetURL(
					`assets/card_still_full1_${event.banner_id}_evolution.png`,
				);
				webpImage.src = getAssetURL(
					`assets/card_still_full1_${event.banner_id}_evolution.webp`,
				);
			}

			return data;
		},
		initialPageParam: 0,
		getNextPageParam: (lastPage, _allPages, lastPageParam) => {
			if (lastPage.length === 0) return undefined;
			return lastPageParam + 1;
		},
		getPreviousPageParam: (_firstPage, _allpages, firstPageParam) => {
			if (firstPageParam <= 1) return undefined;
			return firstPageParam - 1;
		},
		refetchInterval: false,
		refetchOnWindowFocus: false,
		refetchOnMount: false,
		refetchOnReconnect: false,
	});

	const events = eventsData?.pages;

	const [viewOptions, setViewOptions] = useLocalStorage({
		key: "viewOptions__event",
		defaultValue: {
			region: userDB?.setting__game_region || ("en" as GameRegion),
			density: "full" as "full" | "compact",
		},
	});

	let characterIDtoSort: { [key: number]: number } = {};
	characters?.forEach((c) => {
		characterIDtoSort[c.character_id] = c.sort_id;
	});

	return (
		<>
			<PageTitle title={t("title")} />
			{areUnitsPending || areCharactersPending ? (
				<Skeleton height={200} radius="md" />
			) : (
				<SearchOptions
					searchProps={{
						placeholder: t("search.searchPlaceholder"),
						value: searchQuery,
						onChange: (event) => {
							setSearchQuery(event.target.value);
						},
						width: "100%",
					}}
					filters={
						<Group>
							<Select
								label={t("common:search.sortLabel")}
								placeholder={t("common:search.sortPlaceholder")}
								// data={fssOptions.sorts}
								// value={view.sort.type}
								onChange={(value) => {
									if (value) setSortBy(value);
								}}
								sx={{ maxWidth: 200, zIndex: 20 }}
								variant="default"
								icon={<IconArrowsSort size="1em" />}
								{...(searchQuery.length
									? {
											disabled: true,
											data: [
												{
													label: t("common:search.relevance"),
													value: "relevance",
												},
											],
											value: "relevance",
											rightSection: undefined,
										}
									: {
											disabled: false,
											data: [
												{
													label: t("search.sortByEventID"),
													value: "id",
												},
												{
													label: t("serach.sortByEventDate"),
													value: "date",
												},
											],
											value: sortBy,
											rightSection: (
												<Tooltip label="Toggle ascending/descending">
													<ActionIcon
														onClick={() => {
															setIsAscending((prev) => !prev);
														}}
														variant="light"
														color={theme.primaryColor}
													>
														{isAscending ? (
															<IconSortAscending size={16} />
														) : (
															<IconSortDescending size={16} />
														)}
													</ActionIcon>
												</Tooltip>
											),
										})}
							/>
							<MultiSelect
								disabled={!!unitsError}
								label={t("search.unitsLabel")}
								placeholder={t("search.unitsPlaceholder")}
								data={
									units
										? units
												.sort((a: GameUnit, b: GameUnit) => a.id - b.id)
												.map((unit) => {
													return {
														value: unit.id.toString(),
														label: unit.name[0],
													};
												})
										: []
								}
								variant="default"
								searchable
								onChange={(val) => {
									setUnitFilter(val.map((u) => parseInt(u)));
								}}
								value={unitFilter.map((u) => u.toString())}
								sx={{ zIndex: 20, maxWidth: 400 }}
							/>
							<MultiSelect
								label={t("search.charLabel")}
								placeholder={t("search.charPlaceholder")}
								data={(characters ?? [])
									.sort((a, b) => a.sort_id - b.sort_id)
									.map((c: GameCharacter) => {
										return {
											value: c.character_id.toString(),
											label: c.first_name[0],
										};
									})}
								value={characterFilter.map((u) => u.toString())}
								onChange={(val) => {
									setCharacterFilter(val.map((u) => parseInt(u)));
								}}
								sx={{ maxWidth: 400, zIndex: 20 }}
								variant="default"
								searchable
							/>
							<Input.Wrapper id="type" label="Event Type">
								<Chip.Group
									multiple
									value={eventTypeFilter}
									onChange={(val) => {
										setEventTypeFilter(val);
									}}
									spacing={3}
								>
									{[
										{ value: "song", label: t("campaigns:full.event.song") },
										{ value: "tour", label: t("campaigns:full.event.tour") },
										{
											value: "shuffle",
											label: t("campaigns:full.event.shuffle"),
										},
									].map((r) => (
										<Chip
											key={r.value}
											value={r.value}
											radius="md"
											styles={{
												label: { paddingLeft: 10, paddingRight: 10 },
											}}
											variant="filled"
										>
											{r.label}
										</Chip>
									))}
								</Chip.Group>
							</Input.Wrapper>
						</Group>
					}
					resetFilters={() => {
						resetFilters();
					}}
					display={
						<Group align="flex-start">
							<Select
								label={t("common:search.regionForDates")}
								description={t("common:search.regionForDatesDesc")}
								data={gameRegions.map((r) => ({
									value: r.value,
									label: t(`regions:region.${r.value}`),
									icon: r.icon,
								}))}
								icon={
									gameRegions.find((r) => r.value === viewOptions.region)?.icon
								}
								itemComponent={SelectItemForwardRef}
								value={viewOptions.region}
								onChange={(value) => {
									setViewOptions((v) => ({
										...v,
										region: value as GameRegion,
									}));
								}}
								sx={{ maxWidth: 200 }}
								variant="default"
							/>
							<Input.Wrapper label={t("common:search.density")}>
								<SegmentedControl
									sx={{ display: "flex" }}
									value={viewOptions.density}
									onChange={(value) => {
										setViewOptions((v) => ({
											...v,
											density: value as "full" | "compact",
										}));
									}}
									data={[
										{
											value: "full",
											label: (
												<Center>
													<IconLayoutList size={16} />
													<Box ml={10}>{t("common:search.full")}</Box>
												</Center>
											),
										},
										{
											value: "compact",
											label: (
												<Center>
													<IconList size={16} />
													<Box ml={10}>{t("common:search.compact")}</Box>
												</Center>
											),
										},
									]}
								/>
							</Input.Wrapper>
						</Group>
					}
				/>
			)}
			{areEventsPending && (
				<Stack>
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
					<Skeleton height={150} radius="md" />
				</Stack>
			)}
			{events && (
				<InfiniteScroll
					dataLength={events.length}
					hasMore={hasNextPage}
					next={fetchNextPage}
					loader={
						<Center py="sm" my="sm">
							<Loader variant="bars" />
						</Center>
					}
				>
					<ResponsiveGrid width={viewOptions.density === "full" ? "1fr" : 300}>
						{events.length > 0 ? (
							events.map((eventGroup, index) => (
								<Fragment key={index}>
									{eventGroup.map((event) => (
										<EventCard
											key={event.event_id}
											event={event}
											units={units ?? []}
											region={viewOptions.region}
											density={viewOptions.density}
										/>
									))}
								</Fragment>
							))
						) : (
							<Center>
								<Text color="dimmed">{t("search.noMatch")}</Text>
							</Center>
						)}
					</ResponsiveGrid>
				</InfiniteScroll>
			)}
		</>
	);
}

Page.getLayout = getLayout({ wide: true });
export default Page;
