import {useNavigate} from "react-router-dom"
import {Sparkles} from "lucide-react"
import {getAiSummary} from "../../api/aiInsights"
import {useDemo} from "../../context/DemoContext"
import {useTheme} from "../../context/ThemeContext"
import InsightCard from "./InsightCard"
import {useInsightsData} from "./useInsightsData"
import {useRequest} from "./useRequest"

// Demo mode has no backend user for Gemini to read, so it describes the sample data itself.
function getDemoSummary({doses, symptoms}) {
    const doseText = `${doses.taken} of ${doses.scheduled} scheduled doses were logged as taken.`
    const top = symptoms.list[0]

    return top
        ? `${doseText} ${top.name} appeared in ${top.count} symptom ${top.count === 1 ? "entry" : "entries"}.`
        : doseText
}

// "Your AI summary": a short paragraph from Rollie about the selected range, from
// GET /api/ai-insights/summary.
// OWNER: Partner A
function AiSummaryCard({days}) {
    const navigate = useNavigate()
    const {demoMode} = useDemo()
    const {currentTheme} = useTheme()
    const data = useInsightsData(days)
    const request = useRequest(demoMode ? null : days, () => getAiSummary(days))

    return (
        <InsightCard
            title={
                <span className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Your AI summary
                </span>
            }
            linkLabel="Review your logs"
            onLinkClick={() => navigate("/profile")}
        >
            <div aria-live="polite">
                {demoMode && (
                    <>
                        <p className={`${currentTheme.secondaryText} text-sm`}>{getDemoSummary(data)}</p>
                        <p className={`${currentTheme.secondaryText} mt-1 text-xs italic`}>
                            Demo summary, not written by AI.
                        </p>
                    </>
                )}

                {request.loading && (
                    <p className={`${currentTheme.secondaryText} text-sm`}>Rollie is thinking...</p>
                )}

                {request.error && (
                    <>
                        <p role="alert" className={`${currentTheme.dangerText} text-sm`}>{request.error}</p>
                        <button
                            type="button"
                            onClick={request.retry}
                            className={`${currentTheme.accentText} mt-1 text-sm font-semibold underline`}
                        >
                            Try again
                        </button>
                    </>
                )}

                {request.data && (
                    <p className={`${currentTheme.secondaryText} text-sm`}>{request.data.summary}</p>
                )}
            </div>
        </InsightCard>
    )
}

export default AiSummaryCard
