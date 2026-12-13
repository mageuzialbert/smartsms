/** Every IANA time zone the browser knows, for time zone pickers. */
export const TIMEZONES = Intl.supportedValuesOf('timeZone').map((zone) => ({ value: zone, label: zone.replace(/_/g, ' ') }))
