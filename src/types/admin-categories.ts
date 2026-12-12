export interface AdminCategoryItem {
    id: string;
    name: string;
    slug: string | null;
    icon: string | null;
    description: string | null;
    productsCount: number;
}

export interface AdminCategoryPayload {
    name: string;
    slug: string;
    icon: string | null;
    description: string | null;
}

export interface AdminCategoryFieldErrors {
    name?: string;
    slug?: string;
    icon?: string;
    description?: string;
}

export const CATEGORY_NAME_MAX_LENGTH = 255;
export const CATEGORY_SLUG_MAX_LENGTH = 255;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 150;
export const CATEGORY_ICON_MAX_BYTES = 64 * 1024;
export const CATEGORY_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const CYRILLIC_TO_LATIN: Record<string, string> = {
    а: "a",
    б: "b",
    в: "v",
    г: "g",
    д: "d",
    е: "e",
    ё: "yo",
    ж: "zh",
    з: "z",
    и: "i",
    й: "y",
    к: "k",
    л: "l",
    м: "m",
    н: "n",
    о: "o",
    п: "p",
    р: "r",
    с: "s",
    т: "t",
    у: "u",
    ф: "f",
    х: "kh",
    ц: "ts",
    ч: "ch",
    ш: "sh",
    щ: "shch",
    ъ: "",
    ы: "y",
    ь: "",
    э: "e",
    ю: "yu",
    я: "ya",
};

export function transliterateToSlug(value: string): string {
    const transliterated = Array.from(value.toLowerCase())
        .map((char) => CYRILLIC_TO_LATIN[char] ?? char)
        .join("");

    return transliterated
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .replace(/-{2,}/g, "-")
        .slice(0, CATEGORY_SLUG_MAX_LENGTH)
        .replace(/-+$/g, "");
}

export function normalizeCategorySlugInput(value: string): string {
    return value.trim().toLowerCase();
}

export function validateCategoryName(
    value: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
    if (typeof value !== "string") {
        return { ok: false, error: "Укажите название категории." };
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return { ok: false, error: "Укажите название категории." };
    }

    if (trimmed.length > CATEGORY_NAME_MAX_LENGTH) {
        return {
            ok: false,
            error: `Название не должно превышать ${CATEGORY_NAME_MAX_LENGTH} символов.`,
        };
    }

    return { ok: true, value: trimmed };
}

export function validateCategorySlug(
    value: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
    if (typeof value !== "string") {
        return { ok: false, error: "Укажите slug категории." };
    }

    const normalized = normalizeCategorySlugInput(value);
    if (!normalized) {
        return { ok: false, error: "Укажите slug категории." };
    }

    if (normalized.length > CATEGORY_SLUG_MAX_LENGTH) {
        return {
            ok: false,
            error: `Slug не должен превышать ${CATEGORY_SLUG_MAX_LENGTH} символов.`,
        };
    }

    if (!CATEGORY_SLUG_PATTERN.test(normalized)) {
        return {
            ok: false,
            error: "Slug может содержать только строчные латинские буквы, цифры и дефисы.",
        };
    }

    return { ok: true, value: normalized };
}

export function validateCategoryDescription(
    value: unknown,
): { ok: true; value: string | null } | { ok: false; error: string } {
    if (value === null || value === undefined) {
        return { ok: true, value: null };
    }

    if (typeof value !== "string") {
        return { ok: false, error: "Некорректное описание категории." };
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return { ok: true, value: null };
    }

    if (trimmed.length > CATEGORY_DESCRIPTION_MAX_LENGTH) {
        return {
            ok: false,
            error: `Описание не должно превышать ${CATEGORY_DESCRIPTION_MAX_LENGTH} символов.`,
        };
    }

    return { ok: true, value: trimmed };
}

const DISALLOWED_SVG_TAG_PATTERN =
    /<\s*(script|foreignObject|iframe|object|embed|applet|meta|link|base|form|input|button|textarea|select|audio|video)\b/i;
const EVENT_HANDLER_ATTR_PATTERN = /\bon[a-z]+\s*=/i;
const DANGEROUS_URI_PATTERN = /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i;
const EXTERNAL_HREF_PATTERN =
    /\b(?:xlink:)?href\s*=\s*["']\s*(?:https?:)?\/\//i;
const CSS_IMPORT_OR_EXPRESSION_PATTERN = /@import|expression\s*\(|url\s*\(\s*["']?\s*(?:https?:|javascript:)/i;

const SVG_COLOR_PROPERTY_NAMES =
    "fill|stroke|color|stop-color|flood-color|lighting-color";
const PRESERVED_SVG_COLOR_KEYWORD_PATTERN =
    /^(?:none|transparent|inherit|currentcolor|context-fill|context-stroke|initial|unset|revert|revert-layer)$/i;
const SVG_CSS_COLOR_DECLARATION_PATTERN = new RegExp(
    `(^|[;{\\s])(${SVG_COLOR_PROPERTY_NAMES})(\\s*:\\s*)([^;{}]+?)(?=\\s*(?:;|}|$))`,
    "gi",
);
const SVG_ATTR_COLOR_PATTERN = new RegExp(
    `(\\s)(${SVG_COLOR_PROPERTY_NAMES})(\\s*=\\s*)(["'])([\\s\\S]*?)\\4`,
    "gi",
);

function replaceSvgColorValue(rawValue: string): string {
    const trimmed = rawValue.trim();
    if (!trimmed) {
        return rawValue;
    }

    const importantMatch = /\s*!important\s*$/i.exec(trimmed);
    const importantSuffix = importantMatch ? " !important" : "";
    const valueWithoutImportant = importantMatch
        ? trimmed.slice(0, importantMatch.index).trim()
        : trimmed;

    if (
        !valueWithoutImportant ||
        PRESERVED_SVG_COLOR_KEYWORD_PATTERN.test(valueWithoutImportant)
    ) {
        return rawValue;
    }

    const urlMatch = /^(url\s*\([^)]*\))(.*)$/i.exec(valueWithoutImportant);
    if (urlMatch) {
        const [, urlPart, rest] = urlMatch;
        const trimmedRest = rest.trim();
        if (!trimmedRest || PRESERVED_SVG_COLOR_KEYWORD_PATTERN.test(trimmedRest)) {
            return rawValue;
        }
        return `${urlPart} currentColor${importantSuffix}`;
    }

    return `currentColor${importantSuffix}`;
}

function decolorizeCssDeclarations(cssText: string): string {
    return cssText.replace(
        SVG_CSS_COLOR_DECLARATION_PATTERN,
        (
            _match,
            prefix: string,
            property: string,
            separator: string,
            value: string,
        ) => `${prefix}${property}${separator}${replaceSvgColorValue(value)}`,
    );
}

export function decolorizeCategorySvg(svg: string): string {
    let result = svg.replace(
        /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
        (_match, openTag: string, cssContent: string, closeTag: string) =>
            `${openTag}${decolorizeCssDeclarations(cssContent)}${closeTag}`,
    );

    result = result.replace(/<[a-zA-Z][^>]*>/g, (tag) => {
        const withDecolorizedStyle = tag.replace(
            /(\sstyle\s*=\s*)(["'])([\s\S]*?)\2/gi,
            (_match, prefix: string, quote: string, styleContent: string) =>
                `${prefix}${quote}${decolorizeCssDeclarations(styleContent)}${quote}`,
        );

        return withDecolorizedStyle.replace(
            SVG_ATTR_COLOR_PATTERN,
            (
                _match,
                leadingSpace: string,
                attrName: string,
                equalsPart: string,
                quote: string,
                value: string,
            ) =>
                `${leadingSpace}${attrName}${equalsPart}${quote}${replaceSvgColorValue(value)}${quote}`,
        );
    });

    result = result.replace(/^<svg\b[^>]*>/i, (svgOpenTag) => {
        const hasRootFillAttr = /\sfill\s*=/i.test(svgOpenTag);
        const styleMatch = /\sstyle\s*=\s*(["'])([\s\S]*?)\1/i.exec(svgOpenTag);
        const hasRootFillStyle = Boolean(
            styleMatch && /(?:^|;|\s)fill\s*:/i.test(styleMatch[2]),
        );

        if (hasRootFillAttr || hasRootFillStyle) {
            return svgOpenTag;
        }

        return svgOpenTag.replace(/^<svg\b/i, '<svg fill="currentColor"');
    });

    return result;
}

export function sanitizeCategorySvg(
    value: unknown,
): { ok: true; value: string | null } | { ok: false; error: string } {
    if (value === null || value === undefined || value === "") {
        return { ok: true, value: null };
    }

    if (typeof value !== "string") {
        return { ok: false, error: "Некорректный формат SVG-иконки." };
    }

    const trimmed = value.trim();
    if (!trimmed) {
        return { ok: true, value: null };
    }

    const byteLength = new TextEncoder().encode(trimmed).length;
    if (byteLength > CATEGORY_ICON_MAX_BYTES) {
        return {
            ok: false,
            error: "Размер SVG-файла не должен превышать 64 КБ.",
        };
    }

    const cleaned = trimmed
        .replace(/^\uFEFF/, "")
        .replace(/<\?xml[\s\S]*?\?>/gi, "")
        .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
        .replace(/<!--[\s\S]*?-->/g, "")
        .trim();

    if (!/^<svg\b[^>]*>[\s\S]*<\/svg>$/i.test(cleaned)) {
        return {
            ok: false,
            error: "Файл должен содержать корректный SVG-элемент.",
        };
    }

    if (
        DISALLOWED_SVG_TAG_PATTERN.test(cleaned) ||
        EVENT_HANDLER_ATTR_PATTERN.test(cleaned) ||
        DANGEROUS_URI_PATTERN.test(cleaned) ||
        EXTERNAL_HREF_PATTERN.test(cleaned) ||
        CSS_IMPORT_OR_EXPRESSION_PATTERN.test(cleaned)
    ) {
        return {
            ok: false,
            error: "SVG содержит запрещённые теги, скрипты или внешние ссылки.",
        };
    }

    const withXmlns = /^<svg\b[^>]*\bxmlns\s*=/i.test(cleaned)
        ? cleaned
        : cleaned.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');

    return { ok: true, value: withXmlns };
}

export function validateAdminCategoryPayload(input: {
    name?: unknown;
    slug?: unknown;
    icon?: unknown;
    description?: unknown;
}):
    | { ok: true; data: AdminCategoryPayload }
    | { ok: false; error: string; fieldErrors: AdminCategoryFieldErrors } {
    const fieldErrors: AdminCategoryFieldErrors = {};

    const nameResult = validateCategoryName(input.name);
    if (!nameResult.ok) {
        fieldErrors.name = nameResult.error;
    }

    const slugResult = validateCategorySlug(input.slug);
    if (!slugResult.ok) {
        fieldErrors.slug = slugResult.error;
    }

    const iconResult = sanitizeCategorySvg(input.icon);
    if (!iconResult.ok) {
        fieldErrors.icon = iconResult.error;
    }

    const descriptionResult = validateCategoryDescription(input.description);
    if (!descriptionResult.ok) {
        fieldErrors.description = descriptionResult.error;
    }

    const firstError =
        fieldErrors.name ??
        fieldErrors.slug ??
        fieldErrors.icon ??
        fieldErrors.description;

    if (
        firstError ||
        !nameResult.ok ||
        !slugResult.ok ||
        !iconResult.ok ||
        !descriptionResult.ok
    ) {
        return {
            ok: false,
            error: firstError ?? "Проверьте корректность заполнения полей.",
            fieldErrors,
        };
    }

    return {
        ok: true,
        data: {
            name: nameResult.value,
            slug: slugResult.value,
            icon: iconResult.value ? decolorizeCategorySvg(iconResult.value) : null,
            description: descriptionResult.value,
        },
    };
}
