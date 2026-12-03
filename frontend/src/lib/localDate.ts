// Turn an ISO timestamp (UTC) into the device's local day, as YYYY-MM-DD
// ("en-CA" is used because Canada's date format is already year-month-day)
export function localDate(iso: string): string {
    return new Date(iso).toLocaleDateString("en-CA");
}
