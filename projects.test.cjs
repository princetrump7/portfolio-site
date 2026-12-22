const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function element() {
    return {
        value: "", style: {}, children: [], listeners: {}, attributes: {},
        append(...items) { this.children.push(...items); },
        replaceChildren() { this.children = []; },
        setAttribute(key, value) { this.attributes[key] = value; },
        addEventListener(key, fn) { this.listeners[key] = fn; }
    };
}

test("search, sort and expand public projects safely", async () => {
    const elements = Object.fromEntries(["projects-container", "show-more-btn", "project-search",
        "project-sort", "project-status", "project-retry"].map(id => [id, element()]));
    const repos = ["Alpha", "Beta", "Gamma", "Delta"].map((name, i) => ({
        name, description: "<img onerror=alert(1)>", language: "Python",
        html_url: "https://github.com/example/" + name, stargazers_count: i,
        updated_at: "2026-01-01"
    }));
    const context = {
        document: { getElementById: id => elements[id], createElement: element },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
        fetch: async () => ({ ok: true, json: async () => repos }), URL, Date
    };
    vm.runInNewContext(fs.readFileSync(__dirname + "/projects.js", "utf8"), context);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(elements["projects-container"].children.length, 3);
    assert.equal(elements["projects-container"].children[0].children[1].textContent, repos[0].description);
    elements["project-sort"].value = "stars";
    elements["project-sort"].listeners.change();
    assert.equal(elements["projects-container"].children[0].children[0].textContent, "Delta");
    elements["show-more-btn"].listeners.click();
    assert.equal(elements["projects-container"].children.length, 4);
    elements["project-search"].value = "beta";
    elements["project-search"].listeners.input();
    assert.equal(elements["projects-container"].children.length, 1);
    assert.equal(elements["projects-container"].children[0].children[0].textContent, "Beta");
});
