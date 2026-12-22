// Public GitHub projects. Repository text is always rendered as text.
const container = document.getElementById("projects-container");
const more = document.getElementById("show-more-btn");
const search = document.getElementById("project-search");
const sort = document.getElementById("project-sort");
const status = document.getElementById("project-status");
const retry = document.getElementById("project-retry");
const GITHUB_USERNAME = "princetrump7";
const cacheKey = `public_projects_v2_${GITHUB_USERNAME}`;
const ttl = 10 * 60 * 1000;
let repositories = [];
let expanded = false;

function filteredProjects() {
    const query = search.value.trim().toLowerCase();
    return repositories.filter(repo =>
        [repo.name, repo.description, repo.language].some(value =>
            String(value || "").toLowerCase().includes(query)
        )
    ).sort((a, b) => {
        if (sort.value === "stars") return (b.stargazers_count - a.stargazers_count) || a.name.localeCompare(b.name);
        if (sort.value === "name") return a.name.localeCompare(b.name);
        return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });
}

function renderProjects() {
    const matches = filteredProjects();
    container.replaceChildren();
    for (const repo of matches.slice(0, expanded ? matches.length : 3)) {
        const card = document.createElement("article");
        card.className = "card";
        const title = document.createElement("h3");
        title.textContent = repo.name;
        const description = document.createElement("p");
        description.textContent = repo.description || "No description provided.";
        card.append(title, description);
        if (repo.language) {
            const language = document.createElement("p");
            language.style.color = "var(--secondary-color)";
            language.textContent = repo.language;
            card.append(language);
        }
        try {
            const url = new URL(repo.html_url);
            if (url.protocol === "https:" && url.hostname === "github.com") {
                const link = document.createElement("a");
                link.href = url.href;
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = "View code ↗";
                card.append(link);
            }
        } catch (_) { /* Ignore invalid links. */ }
        container.append(card);
    }
    status.textContent = matches.length ? `Showing ${Math.min(matches.length, expanded ? matches.length : 3)} of ${matches.length} projects.` : "No matching projects.";
    more.style.display = matches.length > 3 ? "block" : "none";
    more.textContent = expanded ? "Show fewer projects" : "Show more projects";
    more.setAttribute("aria-expanded", String(expanded));
}

async function loadProjects() {
    retry.hidden = true;
    status.textContent = "Loading public projects…";
    let cached;
    try { cached = JSON.parse(localStorage.getItem(cacheKey) || "null"); } catch (_) { /* Storage unavailable. */ }
    if (cached && Array.isArray(cached.data) && Date.now() - cached.timestamp < ttl) {
        repositories = cached.data;
        renderProjects();
        return;
    }
    try {
        const all = [];
        for (let page = 1; ; page++) {
            const response = await fetch(`https://api.github.com/users/${encodeURIComponent(GITHUB_USERNAME)}/repos?sort=updated&per_page=100&page=${page}`, {
                headers: { Accept: "application/vnd.github+json" }
            });
            if (!response.ok) throw new Error(response.status === 403 ? "GitHub rate limit reached." : "GitHub is unavailable.");
            const batch = await response.json();
            if (!Array.isArray(batch)) throw new Error("Unexpected GitHub response.");
            all.push(...batch.filter(repo => !repo.fork && !repo.archived && typeof repo.name === "string"));
            if (batch.length < 100) break;
        }
        repositories = all;
        try { localStorage.setItem(cacheKey, JSON.stringify({ data: all, timestamp: Date.now() })); } catch (_) { /* Storage unavailable. */ }
        renderProjects();
    } catch (error) {
        if (cached && Array.isArray(cached.data)) {
            repositories = cached.data;
            renderProjects();
            status.textContent += " Showing cached results.";
        } else {
            container.replaceChildren();
            status.textContent = error.message || "Could not load projects.";
        }
        retry.hidden = false;
    }
}

search.addEventListener("input", () => { expanded = false; renderProjects(); });
sort.addEventListener("change", () => { expanded = false; renderProjects(); });
more.addEventListener("click", () => { expanded = !expanded; renderProjects(); });
retry.addEventListener("click", () => { try { localStorage.removeItem(cacheKey); } catch (_) { /* Storage unavailable. */ } loadProjects(); });
loadProjects();
