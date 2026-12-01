import {apiFetch} from "./client"

// /api/ai-insights  (`days` must be 7, 14 or 30)

// Requests still waiting for an answer, so asking twice at once only calls Gemini once.
const pending = new Map()

function fetchOnce(path) {
    if (!pending.has(path)) {
        pending.set(path, apiFetch(path).finally(() => pending.delete(path)))
    }

    return pending.get(path)
}

// -> {summary}
export const getAiSummary = (days) => fetchOnce(`/ai-insights/summary?days=${days}`)

// -> {questions: [three strings]}
export const getPharmacistQuestions = (days) => fetchOnce(`/ai-insights/pharmacist-questions?days=${days}`)
