/**
 * The docs search (createSearchAPI("advanced") in agent-content.ts) tolerates
 * a one-edit typo: fumadocs' advanced index defaults to exact terms, so
 * "authentification" used to find nothing while the simple index tolerates
 * one edit. Margin passes tolerance: 1. This builds the index exactly as
 * agent-content does, with two pages whose terms could shadow each other,
 * and asserts typo'd queries still surface the right page first.
 */
import { createSearchAPI } from "fumadocs-core/search/server"
import { describe, expect, test } from "vitest"

const page = (url: string, title: string, contents: string[]) => ({
    id: `${url}#page`,
    title,
    description: title,
    url,
    breadcrumbs: ["Docs"],
    structuredData: {
        headings: [],
        contents: contents.map((content) => ({ heading: undefined, content })),
    },
})

const indexes = [
    page("/guides/auth", "Authentication", [
        "Authentication uses bearer tokens. Get your API key from the dashboard and authenticate each request.",
    ]),
    page("/guides/webhooks", "Webhooks", [
        "Webhooks sign payloads with a secret. Verify the signature on each delivery.",
    ]),
    page("/api", "API reference", ["The API endpoints."]),
]

// The exact options agent-content.ts passes (minus its per-locale language):
// guard the tolerance against regressions.
const OPTIONS = {
    language: "english",
    indexes,
    search: { tolerance: 1 },
} as const

const searchServer = () => createSearchAPI("advanced", { ...OPTIONS })
const pagesOf = (hits: Awaited<ReturnType<ReturnType<typeof searchServer>["search"]>>) =>
    hits.filter((hit) => hit.type === "page").map((hit) => hit.url)

describe("docs search typo tolerance", () => {
    test("exact terms still match", async () => {
        expect(pagesOf(await (await searchServer()).search("authentication"))).toEqual(["/guides/auth"])
        expect(pagesOf(await (await searchServer()).search("webhook"))).toEqual(["/guides/webhooks"])
    })

    test("a one-edit typo finds the page an exact-only index missed", async () => {
        const exact = createSearchAPI("advanced", { language: "english", indexes })
        expect(pagesOf(await exact.search("authenticaton"))).toEqual([])
        expect(pagesOf(await (await searchServer()).search("authenticaton"))).toEqual(["/guides/auth"])
        expect(pagesOf(await (await searchServer()).search("webhoks"))).toEqual(["/guides/webhooks"])
    })

    test("exact matches outrank typo matches, and 2+ edits stay exact", async () => {
        expect(pagesOf(await (await searchServer()).search("api"))[0]).toBe("/api")
        expect(pagesOf(await (await searchServer()).search("apxl"))).toEqual([])
    })
})
