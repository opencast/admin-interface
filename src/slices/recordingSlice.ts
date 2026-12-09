import { PayloadAction, SerializedError, createSlice } from "@reduxjs/toolkit";
import { recordingsTableConfig } from "../configs/tableConfigs/recordingsTableConfig";
import axios, { AxiosError } from "axios";
import { getURLParams } from "../utils/resourceUtils";
import { addNotification } from "./notificationSlice";
import { TableConfig } from "../configs/tableConfigs/aclsTableConfig";
import { createAppAsyncThunk } from "../createAsyncThunkWithTypes";
import { AppThunk } from "../store";
import { ParseKeys } from "i18next";

/**
 * This file contains redux reducer for actions affecting the state of recordings
 */

type CaptureAgentDevice = { id: string, value: string }

// What the backend reports for an agent when asked for `withParsedCapabilities`
export type ParsedCapabilities = {
	config: {
		local: { capture: boolean, startpaused: boolean },
		stream: { stream: boolean, startpaused: boolean },
	},
	inputs: CaptureAgentDevice[],
	streams: CaptureAgentDevice[],
	streams_default: string,
	positions: CaptureAgentDevice[],
	positions_default: string,
	contents: CaptureAgentDevice[],
	contents_default: string,
	vendorKeys: { key: string, value: string }[],
}

// Lists of options an agent can offer to choose from for each event, besides the inputs
export type CaptureOptionList = "streams" | "positions" | "contents"

export type CaptureOptionField = "streamConfiguration" | "devicePosition" | "deviceContent"

// Id of the option selected for an event. Empty, if the agent does not offer the option.
export type CaptureOptionSelection = Record<CaptureOptionField, string>

// Whether admins may enter values the agent does not offer. Not defined by the capture agent API yet.
export const CUSTOM_CAPTURE_OPTION_VALUES = false;

// The agent declares the available options under `key` and a default under `key.default`.
// One option is chosen per event and stored under `key`.
export const captureOptions: {
	field: CaptureOptionField,
	key: string,
	list: CaptureOptionList,
	label: ParseKeys,
}[] = [
	{
		field: "streamConfiguration",
		key: "capture.stream.configuration",
		list: "streams",
		label: "CAPTURE_AGENT.OPTIONS.STREAM_CONFIGURATION",
	},
	{
		field: "devicePosition",
		key: "capture.ptz.positions",
		list: "positions",
		label: "CAPTURE_AGENT.OPTIONS.POSITION",
	},
	{
		field: "deviceContent",
		key: "capture.content.config",
		list: "contents",
		label: "CAPTURE_AGENT.OPTIONS.CONTENT",
	},
];

// What a 2.x agent can produce: a local recording, which is uploaded to Opencast, and a live stream
export type CaptureOutput = "local" | "stream"

export type CaptureOutputField = "enableLocal" | "enableStream" | "startPausedLocal" | "startPausedStream"

// Per output, whether the event uses it, and whether the agent waits for a manual start on the agent.
// By default, every output the agent is capable of is used and starts at the beginning of the event.
export type CaptureOutputSelection = Record<CaptureOutputField, boolean>

// Whether the event uses an output is stored under `enableKey` as "true" or "false".
// Whether it starts immediately ("true") or waits for a manual start ("false") is stored under `autostartKey`.
export const captureOutputs: {
	output: CaptureOutput,
	enableField: CaptureOutputField,
	enableKey: string,
	startPausedField: CaptureOutputField,
	autostartKey: string,
	label: ParseKeys,
	enableLabel: ParseKeys,
}[] = [
	{
		output: "local",
		enableField: "enableLocal",
		enableKey: "capture.local.enable",
		startPausedField: "startPausedLocal",
		autostartKey: "capture.local.autostart",
		label: "CAPTURE_AGENT.OPTIONS.LOCAL",
		enableLabel: "CAPTURE_AGENT.OPTIONS.ENABLE_LOCAL",
	},
	{
		output: "stream",
		enableField: "enableStream",
		enableKey: "capture.stream.enable",
		startPausedField: "startPausedStream",
		autostartKey: "capture.stream.autostart",
		label: "CAPTURE_AGENT.OPTIONS.STREAM",
		enableLabel: "CAPTURE_AGENT.OPTIONS.ENABLE_STREAM",
	},
];

export type Recording = {
	id: string,
	// Version of the capture agent API the agent uses, "1" or "2"
	apiVersion: string,
	inputs: CaptureAgentDevice[],
	// Options the agent offers for each event, besides the inputs, and which of them is the default
	streams: CaptureAgentDevice[],
	positions: CaptureAgentDevice[],
	contents: CaptureAgentDevice[],
	defaults: Record<CaptureOptionList, string>,
	// What the agent can produce
	outputs: Record<CaptureOutput, { capable: boolean, canStartPaused: boolean }>,
	name: string,
	removable: boolean,
	status: string,
	type: string,
	updated: string,
	url: string,
}

// What an agent offers to choose for each event
export type CaptureAgentCapabilities = Partial<Pick<Recording, "apiVersion" | "inputs" | CaptureOptionList | "defaults" | "outputs">>

export type CaptureSelection = CaptureOptionSelection & CaptureOutputSelection;

type AgentConfiguration = { [key: string]: string };

// A content configuration determines which inputs are recorded and streamed.
// Agents offering contents therefore have no inputs, local capture or streaming to choose.
export const contentOverridesInputs = (agent?: CaptureAgentCapabilities) => (agent?.contents ?? []).length > 0;

// Whether to offer choosing the outputs of an event. Only 2.x agents know about them.
export const offersOutputChoice = (agent?: CaptureAgentCapabilities) =>
	agent?.apiVersion === "2" && !contentOverridesInputs(agent);

// The option of a list to use: the chosen one if the agent offers it, otherwise the agent's default.
// Empty, if the agent does not offer the list.
const resolveOption = (agent: CaptureAgentCapabilities | undefined, list: CaptureOptionList, chosen?: string) => {
	const ids = (agent?.[list] ?? []).map(option => option.id);
	if (ids.length === 0) {
		return "";
	}
	if (chosen && (ids.includes(chosen) || CUSTOM_CAPTURE_OPTION_VALUES)) {
		return chosen;
	}
	const defaultId = agent?.defaults?.[list];
	return defaultId && ids.includes(defaultId) ? defaultId : ids[0];
};

/**
 * The selection for an event as stored in its agent configuration.
 * Without a configuration, this is the selection for a new event: the agent's default options and all outputs it is
 * capable of, starting at the beginning of the event.
 */
export const getCaptureSelection = (
	agent: CaptureAgentCapabilities | undefined,
	configuration?: AgentConfiguration,
): CaptureSelection => {
	const selection = {} as CaptureSelection;
	for (const { field, key, list } of captureOptions) {
		selection[field] = resolveOption(agent, list, configuration?.[key]);
	}
	for (const { enableField, enableKey, startPausedField, autostartKey } of captureOutputs) {
		selection[enableField] = configuration?.[enableKey] !== "false";
		selection[startPausedField] = configuration?.[autostartKey] === "false";
	}
	return selection;
};

// All agent configuration keys written by `getCaptureConfiguration`
export const captureConfigurationKeys = [
	...captureOptions.map(({ key }) => key),
	...captureOutputs.flatMap(({ enableKey, autostartKey }) => [enableKey, autostartKey]),
];

/**
 * The agent configuration keys for the selection of an event, as the agent expects them.
 * Keys for options and outputs the agent does not offer are left out.
 */
export const getCaptureConfiguration = (
	agent: CaptureAgentCapabilities | undefined,
	selection: CaptureSelection,
): AgentConfiguration => {
	const configuration: AgentConfiguration = {};
	for (const { field, key, list } of captureOptions) {
		const option = resolveOption(agent, list, selection[field]);
		if (option !== "") {
			configuration[key] = option;
		}
	}

	if (agent?.apiVersion !== "2") {
		return configuration;
	}
	// If the outputs cannot be chosen, the event uses every output the agent is capable of
	const choice = offersOutputChoice(agent);
	for (const { output, enableField, enableKey, startPausedField, autostartKey } of captureOutputs) {
		const capabilities = agent.outputs?.[output];
		if (!capabilities?.capable) {
			continue;
		}
		const enabled = !choice || selection[enableField];
		configuration[enableKey] = String(enabled);
		// Only agents that can start paused may be asked to wait for a manual start
		if (enabled && capabilities.canStartPaused) {
			configuration[autostartKey] = String(!(choice && selection[startPausedField]));
		}
	}
	return configuration;
};

// An event has to use at least one output, if the outputs can be chosen
export const isCaptureSelectionValid = (agent: CaptureAgentCapabilities | undefined, selection: CaptureSelection) =>
	!offersOutputChoice(agent)
	|| captureOutputs.some(({ output, enableField }) => agent?.outputs?.[output]?.capable && selection[enableField]);

type RecordingState = {
	status: "uninitialized" | "loading" | "succeeded" | "failed",
	error: SerializedError | null,
	results: Recording[],
	columns: TableConfig["columns"],
	total: number,
	count: number,
	offset: number,
	limit: number,
}

// Fill columns initially with columns defined in recordingsTableConfig
const initialColumns = recordingsTableConfig.columns.map(column => ({
	...column,
	deactivated: false,
}));

// Initial state of recordings in redux store
const initialState: RecordingState = {
	status: "uninitialized",
	error: null,
	results: [],
	columns: initialColumns,
	total: 0,
	count: 0,
	offset: 0,
	limit: 0,
};

// fetch recordings from server
export const fetchRecordings = createAppAsyncThunk("recordings/fetchRecordings", async (flag: string | undefined, { getState }) => {
	type Results = {
		Name: string,
		Status: string,
		Update: string,
		URL: string,
		Version?: string,
		parsedCapabilities?: ParsedCapabilities,
	};
	type FetchRecordings = {
		results: Results[],
		total: number,
		count: number,
		offset: number,
		limit: number,
	}
	let res;

	if (flag === "inputs") {
		res = await axios.get<FetchRecordings>(
			"/admin-ng/capture-agents/agents.json",
			{ params: { withParsedCapabilities: true } },
		);
	} else {
		const state = getState();
		const params = getURLParams(state, "recordings");

		// /agents.json?filter={filter}&limit=100&offset=0&withParsedCapabilities=false&sort={sort}
		res = await axios.get<FetchRecordings>("/admin-ng/capture-agents/agents.json", {
			params: params,
		});
	}

	const recordings: FetchRecordings = res.data;

	const captureAgents = [];

	for (const agent of recordings.results) {
		const transformedAgent = {
			id: agent.Name,
			name: agent.Name,
			status: agent.Status,
			updated: agent.Update,
			apiVersion: agent.Version ?? "1",
			inputs: agent.parsedCapabilities?.inputs ?? [],
			streams: agent.parsedCapabilities?.streams ?? [],
			positions: agent.parsedCapabilities?.positions ?? [],
			contents: agent.parsedCapabilities?.contents ?? [],
			defaults: {
				streams: agent.parsedCapabilities?.streams_default ?? "",
				positions: agent.parsedCapabilities?.positions_default ?? "",
				contents: agent.parsedCapabilities?.contents_default ?? "",
			},
			outputs: {
				local: {
					capable: agent.parsedCapabilities?.config?.local?.capture ?? false,
					canStartPaused: agent.parsedCapabilities?.config?.local?.startpaused ?? false,
				},
				stream: {
					capable: agent.parsedCapabilities?.config?.stream?.stream ?? false,
					canStartPaused: agent.parsedCapabilities?.config?.stream?.startpaused ?? false,
				},
			},
			type: "LOCATION",
			url: agent.URL ? agent.URL : "",
			removable:
				"AGENTS.STATUS.OFFLINE" === agent.Status ||
				"AGENTS.STATUS.UNKNOWN" === agent.Status,
			};

		captureAgents.push(transformedAgent);
	}

	return { ...recordings, results: captureAgents };
});

// delete location with provided id
export const deleteRecording = (id: Recording["id"]): AppThunk => dispatch => {
	// API call for deleting a location
	axios
		.delete(`/admin-ng/capture-agents/${id}`)
		.then(res => {
			console.info(res);
			// add success notification
			dispatch(addNotification({ type: "success", key: "LOCATION_DELETED" }));
		})
		.catch((error: AxiosError) => {
			console.error(error);
			// add error notification depending on status code
			if (error.status === 401) {
				dispatch(
					addNotification({ type: "error", key: "LOCATION_NOT_DELETED_NOT_AUTHORIZED" }),
				);
			} else {
				dispatch(addNotification({ type: "error", key: "LOCATION_NOT_DELETED" }));
			}
		});
};

const recordingSlice = createSlice({
	name: "recordings",
	initialState,
	reducers: {
		setRecordingsColumns(state, action: PayloadAction<
			RecordingState["columns"]
		>) {
			state.columns = action.payload;
		},
	},
	// These are used for thunks
	extraReducers: builder => {
		builder
			.addCase(fetchRecordings.pending, state => {
				state.status = "loading";
			})
			.addCase(fetchRecordings.fulfilled, (state, action: PayloadAction<{
				total: RecordingState["total"],
				count: RecordingState["count"],
				limit: RecordingState["limit"],
				offset: RecordingState["offset"],
				results: RecordingState["results"],
			}>) => {
				state.status = "succeeded";
				const recordings = action.payload;
				state.total = recordings.total;
				state.count = recordings.count;
				state.limit = recordings.limit;
				state.offset = recordings.offset;
				state.results = recordings.results;
			})
			.addCase(fetchRecordings.rejected, (state, action) => {
				state.status = "failed";
				state.error = action.error;
			});
	},
});

export const { setRecordingsColumns } = recordingSlice.actions;

// Export the slice reducer as the default export
export default recordingSlice.reducer;
