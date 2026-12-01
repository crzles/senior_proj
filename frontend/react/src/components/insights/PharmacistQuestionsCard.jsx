import {useEffect, useRef, useState} from "react"
import {ArrowRight, MessageCircle, Send, X} from "lucide-react"
import {getAiSummary, getPharmacistQuestions} from "../../api/aiInsights"
import {useDemo} from "../../context/DemoContext"
import {useTheme} from "../../context/ThemeContext"
import pillbugLogo from "../../assets/pillbug-logo.png"
import InsightCard from "./InsightCard"
import {useInsightsData} from "./useInsightsData"

// "Make your next conversation easier": a call to action that opens a chat with Rollie,
// right under the button, to help build questions for a pharmacist or doctor.
// OWNER: Partner B
// The suggested prompts are answered by the backend (/api/ai-insights/...). It has no chat
// route, so Rollie can't answer typed messages yet.
const introMessage = {
    id: "intro",
    from: "rollie",
    text: "Hi, I'm Rollie! I can help you get ready for your next conversation with a pharmacist or doctor. Tap a suggestion below to get started. I'm an AI, so I can't give medical advice.",
}

// The tappable prompts. Each one matches something the backend can answer.
const suggestedPrompts = [
    {id: "questions", text: "Generate me questions to ask my doctor"},
    {id: "summary", text: "Summarize my logs for my doctor"},
]

const typedReply = "I can't answer typed messages yet. Tap a suggestion below and I'll help from there."

// Demo mode has no backend user for Gemini to read, so Rollie answers from the sample data.
function getDemoReply(promptId, {doses, symptoms}, days) {
    const top = symptoms.list[0]

    if (promptId === "summary") {
        const symptomText = top ? ` ${top.name} was the most logged symptom.` : ""

        return {text: `Demo: in the last ${days} days, ${doses.taken} of ${doses.scheduled} doses were logged as taken.${symptomText}`}
    }

    return {
        text: "Demo questions you could ask:",
        list: [
            top
                ? `I've been logging ${top.name.toLowerCase()}. What details should I keep track of?`
                : "What should I write down when I notice a new symptom?",
            "What is the best way to keep track of my medications and doses?",
            "What information should I bring to my next pharmacy visit?",
        ],
    }
}

async function getReply(promptId, days) {
    if (promptId === "summary") {
        const {summary} = await getAiSummary(days)

        return {text: summary}
    }

    const {questions} = await getPharmacistQuestions(days)

    return {text: "Here are some questions you could ask:", list: questions}
}

function PharmacistQuestionsCard({days}) {
    const [open, setOpen] = useState(false)
    const [messages, setMessages] = useState([introMessage])
    const [draft, setDraft] = useState("")
    const [replying, setReplying] = useState(false)

    const {currentTheme} = useTheme()
    const {demoMode} = useDemo()
    const data = useInsightsData(days)
    const logRef = useRef(null)

    // Keep the newest message in view. Only the chat box scrolls, not the whole page.
    useEffect(() => {
        const log = logRef.current

        if (log) {
            log.scrollTop = log.scrollHeight
        }
    }, [messages, replying, open])

    function addMessage(message) {
        setMessages((current) => [...current, {...message, id: current.length}])
    }

    async function askPrompt(prompt) {
        addMessage({from: "user", text: prompt.text})
        setReplying(true)

        try {
            const reply = demoMode ? getDemoReply(prompt.id, data, days) : await getReply(prompt.id, days)

            addMessage({from: "rollie", ...reply})
        } catch (error) {
            addMessage({from: "rollie", text: error.message})
        } finally {
            setReplying(false)
        }
    }

    function handleSend(event) {
        event.preventDefault()

        const text = draft.trim()

        if (!text || replying) {
            return
        }

        addMessage({from: "user", text})
        addMessage({from: "rollie", text: typedReply})
        setDraft("")
    }

    return (
        <InsightCard
            title={
                <span className="flex items-center gap-2">
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    Make your next conversation easier
                </span>
            }
        >
            <p className={`${currentTheme.secondaryText} text-sm mb-3`}>
                If symptoms persist or concern you, discuss your logs with a health professional.
            </p>

            <button
                type="button"
                onClick={() => setOpen((current) => !current)}
                aria-expanded={open}
                className={`w-full py-3 ${currentTheme.primary} text-white font-semibold rounded-xl hover:opacity-90`}
            >
                {open ? (
                    <>
                        Close chat
                        <X className="ml-1 inline h-4 w-4" aria-hidden="true" />
                    </>
                ) : (
                    <>
                        Prepare pharmacist questions
                        <ArrowRight className="ml-1 inline h-4 w-4" aria-hidden="true" />
                    </>
                )}
            </button>

            {open && (
                <div className="mt-3">
                    <div
                        ref={logRef}
                        role="log"
                        aria-live="polite"
                        className={`${currentTheme.inset} flex max-h-72 flex-col gap-2 overflow-y-auto rounded-xl p-3`}
                    >
                        {messages.map((message) =>
                            message.from === "user" ? (
                                <div
                                    key={message.id}
                                    className={`${currentTheme.primary} ml-10 self-end rounded-2xl rounded-br-sm px-3 py-2 text-sm text-white`}
                                >
                                    {message.text}
                                </div>
                            ) : (
                                <div key={message.id} className="mr-10 flex items-end gap-2 self-start">
                                    {/* Rollie's picture, like a contact photo in a text thread */}
                                    <div className={`${currentTheme.card} relative h-8 w-8 shrink-0 overflow-hidden rounded-full`}>
                                        {/* Zoomed in on the head (about 40% across, 70% down the picture),
                                            with some antenna and body in view, and flipped so Rollie
                                            faces the message. */}
                                        <img
                                            src={pillbugLogo}
                                            alt="Rollie"
                                            className="absolute max-w-none"
                                            style={{
                                                width: "170%",
                                                left: "-18%",
                                                top: "-69%",
                                                transform: "scaleX(-1)",
                                                transformOrigin: "40% 70%",
                                            }}
                                        />
                                    </div>
                                    <div className={`${currentTheme.card} ${currentTheme.text} rounded-2xl rounded-bl-sm px-3 py-2 text-sm`}>
                                        <p className={`${currentTheme.accentText} mb-0.5 text-xs font-semibold`}>Rollie</p>
                                        {message.text}
                                        {message.list && (
                                            <ol className="mt-1 list-decimal space-y-1 pl-4">
                                                {message.list.map((item) => (
                                                    <li key={item}>{item}</li>
                                                ))}
                                            </ol>
                                        )}
                                    </div>
                                </div>
                            )
                        )}
                        {replying && (
                            <p className={`${currentTheme.secondaryText} text-xs`}>Rollie is typing...</p>
                        )}
                    </div>

                    {/* Suggested prompts */}
                    <div className="mt-2 flex flex-wrap gap-2">
                        {suggestedPrompts.map((prompt) => (
                            <button
                                key={prompt.id}
                                type="button"
                                onClick={() => askPrompt(prompt)}
                                disabled={replying}
                                className={`${currentTheme.accentSoft} rounded-full px-3 py-1.5 text-xs font-medium hover:opacity-80 disabled:opacity-50`}
                            >
                                {prompt.text}
                            </button>
                        ))}
                    </div>

                    <form onSubmit={handleSend} className="mt-2 flex gap-2">
                        <input
                            type="text"
                            value={draft}
                            onChange={(event) => setDraft(event.target.value)}
                            placeholder="Message Rollie"
                            aria-label="Message Rollie"
                            className={`min-w-0 flex-1 rounded-lg border ${currentTheme.border} bg-transparent px-3 py-2 text-sm outline-none ${currentTheme.text}`}
                        />
                        <button
                            type="submit"
                            aria-label="Send"
                            className={`${currentTheme.primary} rounded-lg px-3 text-white hover:opacity-90`}
                        >
                            <Send className="h-4 w-4" aria-hidden="true" />
                        </button>
                    </form>
                </div>
            )}
        </InsightCard>
    )
}

export default PharmacistQuestionsCard
