import type { ProductCategory } from "@/lib/products";

export type ProfileProductStatus =
  | "approved"
  | "pending"
  | "hidden"
  | "rejected";

export type ProfileConditionFilter = ProductCategory;

export interface ParsedProfileFilters {
  search: string;
  condition?: ProfileConditionFilter;
  status?: ProfileProductStatus;
}

const VALID_CONDITIONS = new Set<string>(["new", "used", "free"]);
const VALID_STATUSES = new Set<string>([
  "approved",
  "pending",
  "hidden",
  "rejected",
]);

function readSingleParam(
  value: string | string[] | null | undefined,
): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value ?? undefined;
}

export function isProfileProductStatus(
  value: string,
): value is ProfileProductStatus {
  return VALID_STATUSES.has(value);
}

export function isProfileConditionFilter(
  value: string,
): value is ProfileConditionFilter {
  return VALID_CONDITIONS.has(value);
}

export function parseProfileFiltersFromRecord(
  params: Record<string, string | string[] | undefined>,
  options: { allowStatus?: boolean } = {},
): ParsedProfileFilters {
  const rawSearch = readSingleParam(params.q)?.trim() ?? "";
  const rawCondition = readSingleParam(params.condition);
  const rawStatus = options.allowStatus
    ? readSingleParam(params.status)
    : undefined;

  return {
    search: rawSearch.slice(0, 100),
    condition:
      rawCondition && isProfileConditionFilter(rawCondition)
        ? rawCondition
        : undefined,
    status:
      rawStatus && isProfileProductStatus(rawStatus) ? rawStatus : undefined,
  };
}

export function parseProfileFiltersFromSearchParams(
  searchParams: URLSearchParams,
  options: { allowStatus?: boolean } = {},
): ParsedProfileFilters {
  const rawSearch = searchParams.get("q")?.trim() ?? "";
  const rawCondition = searchParams.get("condition") ?? undefined;
  const rawStatus = options.allowStatus
    ? (searchParams.get("status") ?? undefined)
    : undefined;

  return {
    search: rawSearch.slice(0, 100),
    condition:
      rawCondition && isProfileConditionFilter(rawCondition)
        ? rawCondition
        : undefined,
    status:
      rawStatus && isProfileProductStatus(rawStatus) ? rawStatus : undefined,
  };
}

export function buildProfileProductsUrl(
  basePath: string,
  filters: ParsedProfileFilters,
): string {
  const params = new URLSearchParams();

  if (filters.search) {
    params.set("q", filters.search);
  }
  if (filters.condition) {
    params.set("condition", filters.condition);
  }
  if (filters.status) {
    params.set("status", filters.status);
  }

  const query = params.toString();
  return query ? `${basePath}?${query}` : basePath;
}
