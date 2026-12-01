import {useEffect, useState} from "react"

// Runs `request` whenever `key` changes and reports how it went. A null key means
// "nothing to ask for". `retry` runs the same request again.
export function useRequest(key, request) {
    const [result, setResult] = useState({})
    const [attempt, setAttempt] = useState(0)

    const requestKey = key === null ? null : `${key}#${attempt}`

    useEffect(() => {
        if (requestKey === null) {
            return
        }

        let cancelled = false

        request().then(
            (data) => {
                if (!cancelled) {
                    setResult({key: requestKey, data})
                }
            },
            (error) => {
                if (!cancelled) {
                    setResult({key: requestKey, error: error.message})
                }
            }
        )

        // An answer for an old key (say, the previous time range) is ignored.
        return () => {
            cancelled = true
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `requestKey` says when to ask again
    }, [requestKey])

    const done = requestKey !== null && result.key === requestKey

    return {
        data: done ? result.data : undefined,
        error: done ? result.error || "" : "",
        loading: requestKey !== null && !done,
        retry: () => setAttempt((current) => current + 1),
    }
}
