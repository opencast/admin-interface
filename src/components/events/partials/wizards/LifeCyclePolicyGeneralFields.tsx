import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { FieldArray, FieldProps, FormikProps } from "formik";
import { Field } from "../../../shared/Field";
import RenderField from "../../../shared/wizard/RenderField";
import { ALL_TARGET_FILTER_TYPES, EVENT_TARGET_FILTERS, LifeCyclePolicy, TargetFilter } from "../../../../slices/lifeCycleSlice";
import { useAppDispatch, useAppSelector } from "../../../../store";
import { getLifeCyclePolicyActions, getLifeCyclePolicyTargetTypes, getLifeCyclePolicyTimings } from "../../../../selectors/lifeCycleDetailsSelectors";
import DropDown from "../../../shared/DropDown";
import { getEventMetadata } from "../../../../selectors/eventSelectors";
import { fetchEventMetadata } from "../../../../slices/eventSlice";
import { formatWorkflowsForDropdown } from "../../../../utils/dropDownUtils";
import { getWorkflowDef } from "../../../../selectors/workflowSelectors";
import { fetchWorkflowDef } from "../../../../slices/workflowSlice";
import RenderWorkflowConfig, { Configuration } from "./RenderWorkflowConfig";
import { setDefaultConfig } from "../../../../utils/workflowPanelUtils";
import ButtonLikeAnchor from "../../../shared/ButtonLikeAnchor";
import { LuCircleX, LuInfo } from "react-icons/lu";
import { ParseKeys } from "i18next";

/**
 * This component renders the general fields of a lifecycle policy, for creating and for editing one
 */
const LifeCyclePolicyGeneralFields = <T extends LifeCyclePolicy & {targetFiltersTransformed: { [key: string]: (TargetFilter & { filter: string })[] }}>({
	formik,
	isNew,
	readOnly = false,
}: {
	formik: FormikProps<T>,
	isNew: boolean,
	readOnly?: boolean,
}) => {
	const { t } = useTranslation();
	const dispatch = useAppDispatch();

	const actions = useAppSelector(state => getLifeCyclePolicyActions(state));
	const targetTypes = useAppSelector(state => getLifeCyclePolicyTargetTypes(state));
	const timings = useAppSelector(state => getLifeCyclePolicyTimings(state));
	const metadataFields = useAppSelector(state => getEventMetadata(state));

	useEffect(() => {
		dispatch(fetchEventMetadata());
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const createTargetFilter = (): TargetFilter => {
		return {
			value: "",
			type: "SEARCH",
			must: true,
		};
	};

	const filterOptions = (targetType: string) => {
		switch (targetType) {
			case "EVENT":
				return EVENT_TARGET_FILTERS;
			default:
				return [];
		}
	};

	const findFilter = (filter: string) => filterOptions(formik.values.targetType).find(option => option.id === filter);

	const findMetadataField = (filter: string) => {
		const metadataId = findFilter(filter)?.metadataId;
		return metadataId ? metadataFields.fields.find(field => field.id === metadataId) : undefined;
	};

	// Filters of older policies may not be known, so show them as they are
	const filterLabel = (filter: string) => findFilter(filter)
		? t(`LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.FILTERS.${filter}` as ParseKeys)
		: filter;

	const filterTargetTypesByFilter = (filter: string) => findFilter(filter)?.types ?? ALL_TARGET_FILTER_TYPES;

	// A date in the past is most likely a mistake, as the policy would be applied right away
	const isActionDateInPast = formik.values.timing === "SPECIFIC_DATE"
		&& !!formik.values.actionDate
		&& formik.values.actionDate !== formik.initialValues.actionDate
		&& new Date(formik.values.actionDate) < new Date();


	return (
		<fieldset disabled={readOnly} className="lifecycle-policy-fields">
			<div className="obj tbl-list">
				<header className="no-expand">{t("LIFECYCLE.POLICIES.NEW.GENERAL.CAPTION")}</header>
				<table className="main-tbl">
					<tbody>

					<tr>
						<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TITLE")}<i className="required">*</i></td>
						<td className="editable">
							<Field
									type="text"
									name="title"
									metadataField={{
										type: "text",
										required: true,
										collection: undefined,
										id: undefined,
									}}
									component={RenderField}
									isFirstField
								/>
							</td>
					</tr>
					{!isNew &&
						<tr>
							<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ISACTIVE")}<i className="required">*</i></td>
							<td className="editable">
								<Field
									type="checkbox"
									name="isActive"
									disabled={true}
								/>
							</td>
						</tr>
					}
					{!isNew &&
						<tr>
							<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ISCREATEDFROMCONFIG")}</td>
							<td className="editable">
								<Field
									type="checkbox"
									name="isCreatedFromConfig"
									disabled={true}
								/>
							</td>
						</tr>
					}
					<tr>
						<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETTYPE")}<i className="required">*</i></td>
						<td className="editable">
							<Field
								key={targetTypes?.join(",") ?? "targetTypes_empty"}
								name="targetType"
								metadataField={{
									type: "text",
									required: true,
									collection: targetTypes.map(element => ({ value: element, name: element })),
									id: "language",
								}}
								component={RenderField}
							/>
						</td>
					</tr>
					<tr>
						<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TIMING")}<i className="required">*</i></td>
						<td className="editable">
							<Field
								key={timings?.join(",") ?? "timings_empty"}
								name={"timing"}
								metadataField={{
									type: "text",
									required: true,
									collection: timings.map(element => ({ value: element, name: element })),
									id: "language",
								}}
								component={RenderField}
							/>
						</td>
					</tr>
					<tr>
						<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ACTION")}<i className="required">*</i></td>
						<td className="editable">
							<Field
								key={actions?.join(",") ?? "actions_empty"}
								name={"action"}
								metadataField={{
									type: "text",
									required: true,
									collection: actions.map(element => ({ value: element, name: element })),
									id: "language",
								}}
								component={RenderField}
							/>
						</td>
					</tr>
					{formik.values.timing === "SPECIFIC_DATE" &&
					<tr>
						<td>
							{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ACTIONDATE")}
							{formik.values.timing === "SPECIFIC_DATE" && <i className="required">*</i>}
						</td>
						<td className="editable">
							<Field
								name={"actionDate"}
								// component={DateTimePickerField}
								metadataField={{
									type: "date",
									required: false,
									collection: undefined,
									id: undefined,
								}}
								component={RenderField}
							/>
						</td>
					</tr>
					}
					{isActionDateInPast &&
					<tr>
						<td colSpan={2}>
							<div className="alert sticky warning">
								<p>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ACTIONDATE_IN_PAST")}</p>
							</div>
						</td>
					</tr>
					}
					{formik.values.timing === "REPEATING" &&
					<tr>
						<td>
							{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.CRONTRIGGER")}
							{formik.values.timing === "REPEATING" && <i className="required">*</i>}
						</td>
						<td>
							<Field
								type="cron"
								name="cronTrigger"
								metadataField={{
									type: "cron",
									required: false,
									collection: undefined,
									id: undefined,
								}}
								component={RenderField}
							/>
						</td>
					</tr>
					}
					{!isNew &&
						<tr>
							<td>{t("LIFECYCLE.POLICIES.DETAILS.GENERAL.ID")}</td>
							<td className="editable">
								{formik.values.id}
							</td>
						</tr>
					}

					</tbody>
				</table>
			</div>

			<div></div>


			{/* Target Filters like the ACLs
						Can we make "key" a dropdown?
						Type of "Value" should depend on key, e.g. for key "start_date" show a date picker
			*/}
			<div className="obj tbl-list">
				<header>
					{ t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.CAPTION") }
				</header>

				<table className="main-tbl">
					{/* column headers */}
					<thead>
						<tr>
							<th>
								{ t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.FILTER") }
							</th>
							<th className="fit">
								{ t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.VALUE") }
							</th>
							<th className="fit">
								{ t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.TYPE") }
								{" "}
								<LuInfo
									data-tooltip-id="my-tooltip"
									data-tooltip-content={t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.TYPE_HELP")}
								/>
							</th>
							<th className="fit">
								{ t("LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.MUST") }
							</th>
							<th className="fit">
								{ t("EVENTS.EVENTS.DETAILS.ACCESS.ACCESS_POLICY.ACTION") }
							</th>
						</tr>
					</thead>

					<tbody>
						{Object.entries(formik.values.targetFiltersTransformed).map(([outerKey, filters]) => {
							if (outerKey !== "dublincore/episode") { return null; }

							return (
								<FieldArray
									key={outerKey}
									name={`targetFiltersTransformed.${outerKey}`}
									render={arrayHelpers => (
										<>
											{Object.entries(filters).map(([key, filter], index) => {
												const metadataField = findMetadataField(filter.filter);

												return (
													<tr key={index}>
														<td className="editable">
															<Field
																name={`targetFiltersTransformed.${outerKey}.${key}.filter`}
																text={filter.filter ? filterLabel(filter.filter) : ""}
																options={filterOptions(formik.values.targetType)
																	.filter(option => !option.hidden || option.id === filter.filter)
																	.map(option => ({ value: option.id, label: filterLabel(option.id) }))}
																component={DropdownField}
																onChangeOverride={(element: { value: string; label: string } | null) => {
																	formik.setFieldValue(`targetFiltersTransformed.${outerKey}.${key}.value`, undefined);
																	formik.setFieldValue(`targetFiltersTransformed.${outerKey}.${key}.filter`, element?.value ?? undefined);
																	// Reset type when filter changes
																	formik.setFieldValue(`targetFiltersTransformed.${outerKey}.${key}.type`, element?.value ? filterTargetTypesByFilter(element?.value)[0] : undefined);
																}}
															/>
														</td>
														<td className="editable">
															<Field
																key={`type-${filter.filter}-${index}`} // ensures rerender when filter changes
																name={`targetFiltersTransformed.${outerKey}.${key}.value`}
																metadataField={{
																	type: findFilter(filter.filter)?.type ?? "text",
																	required: true,
																	collection: metadataField?.collection,
																	translatable: metadataField?.translatable,
																	id: filter.filter,
																}}
																component={RenderField}
															/>
														</td>
														<td className="editable">
															<Field
																key={`type-${filter.filter}-${index}`} // ensures rerender when filter changes
																name={`targetFiltersTransformed.${outerKey}.${key}.type`}
																text={filter.type ?? ""}
																options={filterTargetTypesByFilter(filter.filter)
																	.map(type => ({ value: type, label: type }))}
																component={DropdownField}
															/>
														</td>
														<td className="editable">
															<Field
																type="checkbox"
																name={`targetFiltersTransformed.${outerKey}.${key}.must`}
															/>
														</td>
														<td>
															{!readOnly &&
																<ButtonLikeAnchor
																	onClick={() => arrayHelpers.remove(index)}
																	className="action-cell-button remove"
																>
																	<LuCircleX />
																</ButtonLikeAnchor>
															}
														</td>
													</tr>
												);
											})}
											{!readOnly &&
												<tr>
													<td colSpan={5}>
														<ButtonLikeAnchor
															onClick={() =>
																arrayHelpers.push(createTargetFilter())
															}
															className="button-like-anchor"
														>
															+{" "}
															{t(
																"LIFECYCLE.POLICIES.DETAILS.GENERAL.TARGETFILTERS.NEW",
															)}
														</ButtonLikeAnchor>
													</td>
												</tr>
											}
										</>
									)}
								/>
							);
						})}
					</tbody>
				</table>
			</div>

			{formik.values.action === "START_WORKFLOW" &&
				<WorkflowSelector
					formik={formik}
				/>
			}
		</fieldset>
	);
};


export default LifeCyclePolicyGeneralFields;

const DropdownField = ({
	field,
	form: { setFieldValue },
	text,
	options,
	onChangeOverride,
}: {
	field: FieldProps["field"]
	form: FieldProps["form"]
	text: string,
	options: { value: string, label: string }[]
	onChangeOverride?: (element: { value: string; label: string } | null) => void
}) => {
	const { t } = useTranslation();

	const handleChange = (element: { value: string; label: string } | null) => {
		if (onChangeOverride) {
			onChangeOverride(element);
		} else if (element) {
			setFieldValue(field.name, element.value);
		}
	};

	return (
		<DropDown
			value={field.value as string}
			text={text}
			options={options}
			required={true}
			handleChange={handleChange}
			placeholder={`-- ${t("SELECT_NO_OPTION_SELECTED")} --`}
			skipTranslate
			customCSS={{
				width: "100%",
			}}
		/>
	);
};

const WorkflowSelector = <T extends LifeCyclePolicy & {targetFiltersTransformed: { [key: string]: (TargetFilter & { filter: string })[] }}>({
	formik,
}: {
	formik: FormikProps<T>,
}) => {
	const { t } = useTranslation();
	const dispatch = useAppDispatch();

	const workflowDef = useAppSelector(state => getWorkflowDef(state));
	// const lol = JSON.parse(formik.values.actionParameters.workflowParameters)

	useEffect(() => {
		// Load workflow definitions for selecting
		dispatch(fetchWorkflowDef("tasks"));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const setDefaultValues = (value: string) => {
		const workflowId = value;
		// fill values with default configuration of chosen workflow
		const defaultConfiguration = setDefaultConfig(workflowDef, workflowId);

		// set default configuration in formik
		formik.setFieldValue("actionParameters.workflowParameters", defaultConfiguration);
		// set chosen workflow in formik
		formik.setFieldValue("actionParameters.workflowId", workflowId);
	};

	return (
		<div className="obj quick-actions">
			<header>
				{t("EVENTS.EVENTS.NEW.PROCESSING.SELECT_WORKFLOW")}
			</header>
			<div className="obj-container padded">
				{workflowDef.length > 0 ? (
					<div className="editable">
						<DropDown
							value={formik.values.actionParameters.workflowId}
							text={
								workflowDef.find(
									workflow =>
										formik.values.actionParameters.workflowId === workflow.id,
								)?.title ?? ""
							}
							options={formatWorkflowsForDropdown(workflowDef)}
							required={true}
							handleChange={element => {
								if (element) {
									setDefaultValues(element.value as string);
								}
							}}
							placeholder={t(
								"EVENTS.EVENTS.NEW.PROCESSING.SELECT_WORKFLOW",
							)}
							customCSS={{ width: "100%" }}
						/>
					</div>
				) : (
					<span>
						{t("EVENTS.EVENTS.NEW.PROCESSING.SELECT_WORKFLOW_EMPTY")}
					</span>
				)}

				{/* Configuration panel of selected workflow */}
				<div className="collapsible-box">
					<div
						id="new-event-workflow-configuration"
						className="checkbox-container obj-container"
					>
						{formik.values.actionParameters.workflowId ? (
							<RenderWorkflowConfig
								displayDescription
								workflowId={formik.values.actionParameters.workflowId as string}
								configuration={formik.values.actionParameters.workflowParameters as Configuration}
								configurationName={"actionParameters.workflowParameters"}
							/>
						) : null}
					</div>
				</div>
			</div>
		</div>
	);
};
