import {
    createAdminBanner,
    getAdminBanners,
    getBannerAdminActor,
} from "@/lib/admin-banners";
import { validateAdminBannerPayload } from "@/types/admin-banners";

export async function GET() {
    try {
        const actorResult = await getBannerAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для управления баннерами." },
                { status: 403 },
            );
        }

        const items = await getAdminBanners();
        return Response.json({ items });
    } catch (error) {
        console.error("Failed to load admin banners", error);
        return Response.json(
            { error: "Не удалось загрузить баннеры. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}

export async function POST(request: Request) {
    try {
        const actorResult = await getBannerAdminActor();

        if (actorResult.status === "unauthorized") {
            return Response.json(
                { error: "Необходимо войти в аккаунт." },
                { status: 401 },
            );
        }

        if (actorResult.status === "forbidden") {
            return Response.json(
                { error: "Недостаточно прав для создания баннера." },
                { status: 403 },
            );
        }

        let body: unknown;
        try {
            body = await request.json();
        } catch {
            return Response.json(
                { error: "Некорректный формат запроса." },
                { status: 400 },
            );
        }

        if (!body || typeof body !== "object") {
            return Response.json(
                { error: "Некорректный формат запроса." },
                { status: 400 },
            );
        }

        const payload = body as {
            slot?: unknown;
            imageUrl?: unknown;
            alt?: unknown;
            href?: unknown;
            openInNewTab?: unknown;
            isActive?: unknown;
            startsAt?: unknown;
            endsAt?: unknown;
        };

        const validation = validateAdminBannerPayload(payload);
        if (!validation.ok) {
            return Response.json(
                {
                    error: validation.error,
                    fieldErrors: validation.fieldErrors,
                },
                { status: 400 },
            );
        }

        const item = await createAdminBanner(validation.data, actorResult.actor.id);
        return Response.json({ item }, { status: 201 });
    } catch (error) {
        console.error("Failed to create admin banner", error);
        return Response.json(
            { error: "Не удалось создать баннер. Попробуйте ещё раз." },
            { status: 500 },
        );
    }
}
