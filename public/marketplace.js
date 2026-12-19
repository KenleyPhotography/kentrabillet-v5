const grid = document.getElementById("eventsGrid");
const status = document.getElementById("eventsStatus");
const search = document.getElementById("eventSearch");

document.getElementById("year").textContent =
    new Date().getFullYear();

let events = [];

function element(tag,className,text) {

    const node = document.createElement(tag);

    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;

    return node;
}

function render() {

    grid.replaceChildren();

    const query = search.value.trim().toLowerCase();

    const filtered = events.filter(event =>
        [event.name,event.venue,event.description]
            .join(" ")
            .toLowerCase()
            .includes(query)
    );

    status.textContent = filtered.length
        ? ""
        : "Aucun événement disponible pour le moment.";

    for (const event of filtered) {

        const card = element("article","event-card");

        const poster = element("div","event-poster");

        if (
            typeof event.poster_url === "string" &&
            /^data:image\/(jpeg|png|webp);base64,/.test(event.poster_url)
        ) {
            const image = document.createElement("img");
            image.src = event.poster_url;
            image.alt = event.name;
            image.loading = "lazy";
            poster.append(image);
        } else {
            poster.append(
                element("div","event-placeholder",event.name)
            );
        }

        const content = element("div","event-content");

        const date = event.event_date
            ? new Date(event.event_date).toLocaleDateString("fr-FR")
            : "";

        content.append(
            element("h3","",event.name),
            element(
                "div",
                "event-meta",
                [event.venue,date].filter(Boolean).join(" | ")
            )
        );

        if (event.price !== null) {

            const price = new Intl.NumberFormat("fr-FR",{
                maximumFractionDigits:2
            }).format(event.price / 100);

            content.append(
                element("div","event-price","Dès "+price+" HTG")
            );
        }

        const url = "/event.html?id="+encodeURIComponent(event.id);

        if (event.available) {

            const link = element(
                "a","event-button","Voir l’événement"
            );

            link.href = url;

            content.append(link);

        } else {

            content.append(
                element(
                    "div",
                    "event-button event-unavailable",
                    "Billets indisponibles"
                )
            );

            const access = element(
                "a","event-access","J'ai un code d'accès"
            );

            access.href = url;

            content.append(access);
        }

        card.append(poster,content);
        grid.append(card);
    }
}

async function loadEvents() {

    try {

        const response = await fetch("/api/public/events",{
            cache:"no-store"
        });

        if (!response.ok) {
            throw new Error("Service indisponible");
        }

        const data = await response.json();

        events = Array.isArray(data.events)
            ? data.events
            : [];

        render();

    } catch(error) {

        status.textContent =
            "Impossible de charger les événements. Réessayez plus tard.";
    }
}

search.addEventListener("input",render);

loadEvents();
