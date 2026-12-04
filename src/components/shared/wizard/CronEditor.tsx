import { useRef } from "react";
import { Cron } from "react-js-cron";
import "react-js-cron/dist/styles.css";
import { ParseKeys } from "i18next";
import { useTranslation } from "react-i18next";
import { hasMonthDaysAndWeekDays } from "../../../utils/validate";

// Daily at midnight. Without a value the editor would show a schedule, but not report it.
const DEFAULT_VALUE = "0 0 * * *";

// In the order of cron, which starts with Sunday
const WEEK_DAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const MONTHS = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

/**
 * Lets the user pick a schedule, as a Unix cron expression like the external API expects.
 * Use it with React.lazy, as only few pages need it.
 */
const CronEditor = ({
	value,
	onChange,
}: {
	value: string,
	onChange: (value: string) => void,
}) => {
	const { t } = useTranslation();
	const containerRef = useRef<HTMLDivElement>(null);

	const locale = {
		everyText: t("CRON_EDITOR.EVERY_TEXT"),
		emptyMonths: t("CRON_EDITOR.EMPTY_MONTHS"),
		emptyMonthDays: t("CRON_EDITOR.EMPTY_MONTH_DAYS"),
		emptyMonthDaysShort: t("CRON_EDITOR.EMPTY_MONTH_DAYS_SHORT"),
		emptyWeekDays: t("CRON_EDITOR.EMPTY_WEEK_DAYS"),
		emptyWeekDaysShort: t("CRON_EDITOR.EMPTY_WEEK_DAYS_SHORT"),
		emptyHours: t("CRON_EDITOR.EMPTY_HOURS"),
		emptyMinutes: t("CRON_EDITOR.EMPTY_MINUTES"),
		emptyMinutesForHourPeriod: t("CRON_EDITOR.EMPTY_MINUTES_FOR_HOUR_PERIOD"),
		yearOption: t("CRON_EDITOR.YEAR"),
		monthOption: t("CRON_EDITOR.MONTH"),
		weekOption: t("CRON_EDITOR.WEEK"),
		dayOption: t("CRON_EDITOR.DAY"),
		hourOption: t("CRON_EDITOR.HOUR"),
		minuteOption: t("CRON_EDITOR.MINUTE"),
		prefixPeriod: t("CRON_EDITOR.PREFIX_PERIOD"),
		prefixMonths: t("CRON_EDITOR.PREFIX_MONTHS"),
		prefixMonthDays: t("CRON_EDITOR.PREFIX_MONTH_DAYS"),
		prefixWeekDays: t("CRON_EDITOR.PREFIX_WEEK_DAYS"),
		prefixWeekDaysForMonthAndYearPeriod: t("CRON_EDITOR.PREFIX_WEEK_DAYS_FOR_MONTH_AND_YEAR_PERIOD"),
		prefixHours: t("CRON_EDITOR.PREFIX_HOURS"),
		prefixMinutesForHourPeriod: t("CRON_EDITOR.PREFIX_MINUTES_FOR_HOUR_PERIOD"),
		suffixMinutesForHourPeriod: t("CRON_EDITOR.SUFFIX_MINUTES_FOR_HOUR_PERIOD"),
		errorInvalidCron: t("CRON_EDITOR.INVALID"),
		weekDays: WEEK_DAYS.map(day => t(`EVENTS.EVENTS.NEW.WEEKDAYSLONG.${day}` as ParseKeys)),
		altWeekDays: WEEK_DAYS.map(day => t(`EVENTS.EVENTS.NEW.WEEKDAYS.${day}` as ParseKeys)),
		months: MONTHS.map(month => t(`CRON_EDITOR.MONTHS.${month}` as ParseKeys)),
		altMonths: MONTHS.map(month => t(`CRON_EDITOR.MONTHS_SHORT.${month}` as ParseKeys)),
	};

	return (
		<div ref={containerRef}>
			<Cron
				value={value || DEFAULT_VALUE}
				setValue={(newValue: string) => {
					// The editor also reports the value it was given, which is no change.
					// The default value is reported, so that it gets saved.
					if (newValue !== value) {
						onChange(newValue);
					}
				}}
				// Rendering the dropdowns inside the editor keeps them in the modal,
				// so they are shown above it and can be used despite its focus trap
				getPopupContainer={() => containerRef.current ?? document.body}
				// Without "reboot", which the backend does not understand
				allowedPeriods={["year", "month", "week", "day", "hour", "minute"]}
				clockFormat="24-hour-clock"
				clearButton={false}
				locale={locale}
			/>
			{hasMonthDaysAndWeekDays(value || DEFAULT_VALUE) &&
				<div className="alert sticky warning">
					<p>{t("CRON_EDITOR.MONTH_DAYS_AND_WEEK_DAYS")}</p>
				</div>
			}
		</div>
	);
};

export default CronEditor;
