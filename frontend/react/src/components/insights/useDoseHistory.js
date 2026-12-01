import {listDoseHistory} from "../../api/medications"
import {useDemo} from "../../context/DemoContext"
import {getRangeDates} from "./insightsRange"
import {useRequest} from "./useRequest"

function toDateKey(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0")
    const day = String(date.getDate()).padStart(2, "0")

    return `${date.getFullYear()}-${month}-${day}`
}

async function loadDoseHistory(days) {
    const {start, end} = getRangeDates(days)
    const doses = await listDoseHistory(toDateKey(start), toDateKey(end))

    return Object.fromEntries(
        doses.map((dose) => [`${dose.med_id}|${dose.dose_date}|${dose.dose_time}`, dose.taken_at])
    )
}

// The doses logged over the last `days` days, keyed like `doseLogs`. Demo mode already has
// its whole week in `doseLogs`, so nothing is requested there.
export function useDoseHistory(days) {
    const {demoMode} = useDemo()

    return useRequest(demoMode ? null : days, () => loadDoseHistory(days))
}
