export type BannerSlot = "large" | "small";

export type BannerStatus = "active" | "scheduled" | "expired" | "hidden";

export interface AdminBannerItem {
    id: string;
    slot: BannerSlot;
    imageUrl: string;
    alt: string;
    href: string | null;
    openInNewTab: boolean;
    isActive: boolean;
    position: number;
    startsAt: string | null;
    endsAt: string | null;
    createdAt: string;
    updatedAt: string;
}

export interface PublicBannerItem {
    id: string;
    slot: BannerSlot;
    imageUrl: string;
    alt: string;
    href: string | null;
    openInNewTab: boolean;
}

export interface AdminBannerPayload {
    slot: BannerSlot;
    imageUrl: string;
    alt: string;
    href: string | null;
    openInNewTab: boolean;
    isActive: boolean;
    startsAt: Date | null;
    endsAt: Date | null;
}

export interface AdminBannerFieldErrors {
    slot?: string;
    imageUrl?: string;
    alt?: string;
    href?: string;
    startsAt?: string;
    endsAt?: string;
}

export type AdminBannerValidationResult =
    | { ok: true; data: AdminBannerPayload }
    | { ok: false; error: string; fieldErrors: AdminBannerFieldErrors };

export const BANNER_ALT_MAX_LENGTH = 255;
export const BANNER_HREF_MAX_LENGTH = 2048;
export const BANNER_IMAGE_MAX_BYTES = 32 * 1024 * 1024;

export const BANNER_SLOT_META: Record<
    BannerSlot,
    {
        label: string;
        pluralLabel: string;
        aspectLabel: string;
        recommendedSize: string;
    }
> = {
    large: {
        label: "Крупный",
        pluralLabel: "Крупные баннеры",
        aspectLabel: "21:9",
        recommendedSize: "1680×720 px",
    },
    small: {
        label: "Малый",
        pluralLabel: "Малые баннеры",
        aspectLabel: "1:1",
        recommendedSize: "720×720 px",
    },
};

export const BANNER_STATUS_LABELS: Record<BannerStatus, string> = {
    active: "Активен",
    scheduled: "Запланирован",
    expired: "Завершён",
    hidden: "Скрыт",
};

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const MOSCOW_OFFSET_MS = 3 * 60 * 60 * 1000;

export function isBannerSlot(value: unknown): value is BannerSlot {
    return value === "large" || value === "small";
}

export function parseMoscowDateBoundary(
    value: string,
    boundary: "start" | "end",
): Date | null {
    const match = DATE_ONLY_PATTERN.exec(value.trim());
    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return null;
    }

    const timePart = boundary === "start" ? "00:00:00.000" : "23:59:59.999";
    const parsed = new Date(`${match[1]}-${match[2]}-${match[3]}T${timePart}+03:00`);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function parseMoscowDateTime(
    value: string,
    boundary: "start" | "end",
): Date | null {
    const match = DATE_TIME_PATTERN.exec(value.trim());
    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hours = Number(match[4]);
    const minutes = Number(match[5]);
    const seconds = match[6] !== undefined ? Number(match[6]) : null;

    if (
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59 ||
        (seconds !== null && (seconds < 0 || seconds > 59))
    ) {
        return null;
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return null;
    }

    const secondsPart =
        seconds !== null
            ? `${match[6]}.000`
            : boundary === "end" && hours === 23 && minutes === 59
                ? "59.999"
                : "00.000";

    const parsed = new Date(
        `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}:${secondsPart}+03:00`,
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function isoToMoscowDateInput(iso: string | null): string {
    if (!iso) {
        return "";
    }

    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return "";
    }

    const moscow = new Date(parsed.getTime() + MOSCOW_OFFSET_MS);
    const year = moscow.getUTCFullYear();
    const month = String(moscow.getUTCMonth() + 1).padStart(2, "0");
    const day = String(moscow.getUTCDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}

export function isoToMoscowTimeInput(iso: string | null): string {
    if (!iso) {
        return "";
    }

    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) {
        return "";
    }

    const moscow = new Date(parsed.getTime() + MOSCOW_OFFSET_MS);
    const hours = String(moscow.getUTCHours()).padStart(2, "0");
    const minutes = String(moscow.getUTCMinutes()).padStart(2, "0");

    return `${hours}:${minutes}`;
}

export function isoToMoscowDisplayDate(iso: string | null): string | null {
    const input = isoToMoscowDateInput(iso);
    if (!input) {
        return null;
    }

    const [year, month, day] = input.split("-");
    return `${day}.${month}.${year}`;
}

export function isoToMoscowDisplayDateTime(iso: string | null): string | null {
    const date = isoToMoscowDisplayDate(iso);
    const time = isoToMoscowTimeInput(iso);
    if (!date || !time) {
        return null;
    }

    return `${date} ${time}`;
}

export function formatBannerSchedule(
    startsAt: string | null,
    endsAt: string | null,
): string {
    const startLabel = isoToMoscowDisplayDateTime(startsAt);
    const endLabel = isoToMoscowDisplayDateTime(endsAt);

    if (startLabel && endLabel) {
        return `${startLabel} — ${endLabel} (МСК)`;
    }

    if (startLabel) {
        return `С ${startLabel} (МСК)`;
    }

    if (endLabel) {
        return `До ${endLabel} (МСК)`;
    }

    return "Без ограничения по датам";
}

export function getBannerStatus(
    banner: Pick<AdminBannerItem, "isActive" | "startsAt" | "endsAt">,
    nowMs: number = Date.now(),
): BannerStatus {
    if (!banner.isActive) {
        return "hidden";
    }

    if (banner.startsAt) {
        const startsMs = new Date(banner.startsAt).getTime();
        if (!Number.isNaN(startsMs) && startsMs > nowMs) {
            return "scheduled";
        }
    }

    if (banner.endsAt) {
        const endsMs = new Date(banner.endsAt).getTime();
        if (!Number.isNaN(endsMs) && endsMs < nowMs) {
            return "expired";
        }
    }

    return "active";
}

export function validateBannerHref(
    raw: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
    const trimmed = raw.trim();
    if (!trimmed) {
        return { ok: true, value: null };
    }

    if (trimmed.length > BANNER_HREF_MAX_LENGTH) {
        return {
            ok: false,
            error: `Ссылка не должна превышать ${BANNER_HREF_MAX_LENGTH} символов.`,
        };
    }

    if (/\s/.test(trimmed)) {
        return {
            ok: false,
            error: "Ссылка не должна содержать пробелы.",
        };
    }

    if (trimmed.startsWith("/")) {
        if (trimmed.startsWith("//")) {
            return {
                ok: false,
                error: "Используйте относительный путь (начинается с /) или полный URL (https://...).",
            };
        }
        return { ok: true, value: trimmed };
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return {
                ok: false,
                error: "Допустимы только ссылки http://, https:// или относительный путь /...",
            };
        }
        return { ok: true, value: trimmed };
    } catch {
        return {
            ok: false,
            error: "Укажите корректную ссылку (например, /catalog/spinningi или https://example.com).",
        };
    }
}

export function validateBannerImageUrl(
    raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
    const trimmed = raw.trim();
    if (!trimmed) {
        return { ok: false, error: "Загрузите изображение баннера." };
    }

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
        return { ok: true, value: trimmed };
    }

    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
            return {
                ok: false,
                error: "Некорректный адрес изображения.",
            };
        }
        return { ok: true, value: trimmed };
    } catch {
        return {
            ok: false,
            error: "Некорректный адрес изображения.",
        };
    }
}

function parseOptionalDateInput(
    raw: unknown,
    boundary: "start" | "end",
): { ok: true; value: Date | null } | { ok: false; error: string } {
    if (raw === null || raw === undefined) {
        return { ok: true, value: null };
    }

    if (typeof raw !== "string") {
        return { ok: false, error: "Некорректный формат даты." };
    }

    const trimmed = raw.trim();
    if (!trimmed) {
        return { ok: true, value: null };
    }

    if (DATE_ONLY_PATTERN.test(trimmed)) {
        const parsed = parseMoscowDateBoundary(trimmed, boundary);
        if (!parsed) {
            return { ok: false, error: "Укажите существующую дату." };
        }
        return { ok: true, value: parsed };
    }

    if (DATE_TIME_PATTERN.test(trimmed)) {
        const parsed = parseMoscowDateTime(trimmed, boundary);
        if (!parsed) {
            return { ok: false, error: "Укажите корректные дату и время." };
        }
        return { ok: true, value: parsed };
    }

    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
        return { ok: false, error: "Некорректный формат даты." };
    }

    return { ok: true, value: parsed };
}

export function validateAdminBannerPayload(raw: {
    slot?: unknown;
    imageUrl?: unknown;
    alt?: unknown;
    href?: unknown;
    openInNewTab?: unknown;
    isActive?: unknown;
    startsAt?: unknown;
    endsAt?: unknown;
}): AdminBannerValidationResult {
    const fieldErrors: AdminBannerFieldErrors = {};

    const slot = isBannerSlot(raw.slot) ? raw.slot : null;
    if (!slot) {
        fieldErrors.slot = "Выберите формат баннера.";
    }

    const imageUrlRaw = typeof raw.imageUrl === "string" ? raw.imageUrl : "";
    const imageCheck = validateBannerImageUrl(imageUrlRaw);
    if (!imageCheck.ok) {
        fieldErrors.imageUrl = imageCheck.error;
    }

    const alt = typeof raw.alt === "string" ? raw.alt.trim() : "";
    if (!alt) {
        fieldErrors.alt = "Укажите название и alt-текст баннера.";
    } else if (alt.length > BANNER_ALT_MAX_LENGTH) {
        fieldErrors.alt = `Название не должно превышать ${BANNER_ALT_MAX_LENGTH} символов.`;
    }

    const hrefRaw =
        raw.href === null || raw.href === undefined
            ? ""
            : typeof raw.href === "string"
                ? raw.href
                : null;
    let href: string | null = null;
    if (hrefRaw === null) {
        fieldErrors.href = "Некорректный формат ссылки.";
    } else {
        const hrefCheck = validateBannerHref(hrefRaw);
        if (!hrefCheck.ok) {
            fieldErrors.href = hrefCheck.error;
        } else {
            href = hrefCheck.value;
        }
    }

    const openInNewTab =
        typeof raw.openInNewTab === "boolean" ? raw.openInNewTab : false;
    const isActive = typeof raw.isActive === "boolean" ? raw.isActive : true;

    const startsCheck = parseOptionalDateInput(raw.startsAt, "start");
    if (!startsCheck.ok) {
        fieldErrors.startsAt = startsCheck.error;
    }

    const endsCheck = parseOptionalDateInput(raw.endsAt, "end");
    if (!endsCheck.ok) {
        fieldErrors.endsAt = endsCheck.error;
    }

    const startsAt = startsCheck.ok ? startsCheck.value : null;
    const endsAt = endsCheck.ok ? endsCheck.value : null;

    if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
        fieldErrors.endsAt = "Дата и время окончания не могут быть раньше даты и времени начала.";
    }

    if (Object.keys(fieldErrors).length > 0 || !slot || !imageCheck.ok) {
        return {
            ok: false,
            error:
                Object.values(fieldErrors)[0] ??
                "Проверьте корректность заполнения формы.",
            fieldErrors,
        };
    }

    return {
        ok: true,
        data: {
            slot,
            imageUrl: imageCheck.value,
            alt,
            href,
            openInNewTab: href ? openInNewTab : false,
            isActive,
            startsAt,
            endsAt,
        },
    };
}
