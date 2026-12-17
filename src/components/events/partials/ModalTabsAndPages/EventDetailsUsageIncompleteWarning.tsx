import { format, parseISO } from "date-fns";
import { NotificationComponent } from "../../../shared/Notifications";
import { getCurrentLanguageInformation } from "../../../../utils/utils";
import i18n from "../../../../i18n/i18n";

/**
 * Warns that usage statistics from before the completeness threshold might be incomplete or missing
 */
const EventDetailsUsageIncompleteWarning = ({
	completenessThreshold,
}: {
	completenessThreshold: string,
}) => {
	const dateLocale = getCurrentLanguageInformation(i18n.language)?.dateLocale;

	return (
		<NotificationComponent
			notification={{
				type: "warning",
				message: "EVENTS.EVENTS.DETAILS.USAGE.INCOMPLETE_WARNING",
				id: 0,
				parameter: { date: format(parseISO(completenessThreshold), "P", { locale: dateLocale }) },
			}}
		/>
	);
};

export default EventDetailsUsageIncompleteWarning;
