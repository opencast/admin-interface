import { useTranslation } from "react-i18next";
import { Field, useFormikContext } from "formik";
import DropDown from "../../../../shared/DropDown";
import {
	CUSTOM_CAPTURE_OPTION_VALUES,
	CaptureAgentCapabilities,
	CaptureSelection,
	captureOptions,
	captureOutputs,
	isCaptureSelectionValid,
	offersOutputChoice,
} from "../../../../../slices/recordingSlice";

/**
 * Renders a row for every option of a capture agent that can be chosen for an event, and for every output of a 2.x
 * agent, whether the event uses it and whether it starts paused.
 */
const SchedulingCaptureOptions = ({
	agent,
	selection,
	disabled,
}: {
	agent: CaptureAgentCapabilities | undefined,
	selection: CaptureSelection,
	// Only show what is selected
	disabled: boolean,
}) => {
	const { t } = useTranslation();
	const { setFieldValue } = useFormikContext<CaptureSelection>();

	return (
		<>
			{captureOptions.map(({ field, list, label }) => {
				const options = (agent?.[list] ?? []).map((option, index) => ({
					// Agents may not provide translations for their options
					label: t(option.value, option.id),
					value: option.id,
					// Keep the order of the agent
					order: index + 1,
				}));
				if (options.length === 0) {
					return null;
				}
				const selected = options.find(option => option.value === selection[field])?.label ?? selection[field];

				return (
					<tr key={field}>
						<td>{t(label)}</td>
						<td className={disabled ? undefined : "editable"}>
							{field === "deviceContent" && (
								<p>{t("CAPTURE_AGENT.OPTIONS.CONTENT_NOTICE")}</p>
							)}
							{/* There is nothing to choose from a single option */}
							{disabled || (options.length === 1 && !CUSTOM_CAPTURE_OPTION_VALUES)
								? selected
								: (
									<DropDown
										value={selection[field]}
										text={selected}
										options={options}
										required={true}
										creatable={CUSTOM_CAPTURE_OPTION_VALUES}
										skipTranslate={true}
										handleChange={element => {
											if (element) {
												void setFieldValue(field, element.value);
											}
										}}
										placeholder={t(label)}
									/>
								)}
						</td>
					</tr>
				);
			})}
			{offersOutputChoice(agent) && captureOutputs.map(({
				output, enableField, startPausedField, label, enableLabel,
			}) => {
				const capabilities = agent?.outputs?.[output];
				if (!capabilities?.capable) {
					return null;
				}

				return (
					<tr key={output}>
						<td>{t(label)}</td>
						<td>
							{disabled
								? (
									<>
										{t(selection[enableField] ? "YES" : "NO")}
										{selection[enableField] && selection[startPausedField] && (
											<>
												{" "}({t("CAPTURE_AGENT.OPTIONS.START_PAUSED")})
											</>
										)}
									</>
								)
								: (
									<>
										<label>
											<Field name={enableField} type="checkbox" />
											{t(enableLabel)}
										</label>
										{capabilities.canStartPaused && (
											<>
												<label>
													<Field
														name={startPausedField}
														type="checkbox"
														disabled={!selection[enableField]}
													/>
													{t("CAPTURE_AGENT.OPTIONS.START_PAUSED")}
												</label>
												<p>{t("CAPTURE_AGENT.OPTIONS.START_PAUSED_NOTICE")}</p>
											</>
										)}
									</>
								)}
						</td>
					</tr>
				);
			})}
			{!disabled && !isCaptureSelectionValid(agent, selection) && (
				<tr>
					<td />
					<td className="error">{t("CAPTURE_AGENT.OPTIONS.NO_OUTPUT")}</td>
				</tr>
			)}
		</>
	);
};

export default SchedulingCaptureOptions;
