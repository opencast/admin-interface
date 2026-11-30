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
	positions: CaptureAgentDevice[],
	contents: CaptureAgentDevice[],
	vendorKeys: { key: string, value: string }[],
}

// Options an agent can offer to choose from for each event, besides the inputs
export type CaptureOptionField = "streamConfiguration" | "devicePosition" | "deviceContent"

// Ids of the selected options. The options are chosen like the inputs, all of them are selected by default.
export type CaptureOptionSelection = Record<CaptureOptionField, string[]>

// An agent that can start paused primes its capture pipeline at the start of an event, but only stores or streams
// data after a manual start on the agent. Whether an event starts capturing on its own is chosen per output.
export type CaptureAutostartField = "autostartLocal" | "autostartStream"

// Whether the event starts capturing on its own. Events start automatically unless chosen otherwise.
export type CaptureAutostartSelection = Record<CaptureAutostartField, boolean>

// The choice for an event is stored under `key` as "true" or "false", and only offered if the agent can start paused
// for this `output`
export const captureAutostarts: {
	field: CaptureAutostartField,
	key: string,
	output: "local" | "stream",
	label: ParseKeys,
}[] = [
	{
		field: "autostartLocal",
		key: "capture.local.autostart",
		output: "local",
		label: "CAPTURE_AGENT.OPTIONS.AUTOSTART_LOCAL",
	},
	{
		field: "autostartStream",
		key: "capture.stream.autostart",
		output: "stream",
		label: "CAPTURE_AGENT.OPTIONS.AUTOSTART_STREAM",
	},
];

// The agent declares the available options under `key`, the choice for an event is stored under the same key,
// as comma separated ids
export const captureOptions: {
	field: CaptureOptionField,
	key: string,
	list: "streams" | "positions" | "contents",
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
		key: "capture.device.positions",
		list: "positions",
		label: "CAPTURE_AGENT.OPTIONS.POSITION",
	},
	{
		field: "deviceContent",
		key: "capture.device.content",
		list: "contents",
		label: "CAPTURE_AGENT.OPTIONS.CONTENT",
	},
];

export type Recording = {
	id: string,
	inputs: CaptureAgentDevice[],
	// Options the agent offers for each event, besides the inputs
	streams: CaptureAgentDevice[],
	positions: CaptureAgentDevice[],
	contents: CaptureAgentDevice[],
	// Whether the agent can start paused, for each output
	canStartPaused: { local: boolean, stream: boolean },
	name: string,
	removable: boolean,
	status: string,
	type: string,
	updated: string,
	url: string,
}

export type CaptureOptionLists = Partial<Pick<Recording, "streams" | "positions" | "contents" | "canStartPaused">>

// A content configuration overrides the selected inputs. Agents offering contents therefore have no inputs to choose.
export const contentOverridesInputs = (agent?: CaptureOptionLists) => (agent?.contents ?? []).length > 0;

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
			inputs: agent.parsedCapabilities?.inputs ?? [],
			streams: agent.parsedCapabilities?.streams ?? [],
			positions: agent.parsedCapabilities?.positions ?? [],
			contents: agent.parsedCapabilities?.contents ?? [],
			canStartPaused: {
				local: agent.parsedCapabilities?.config?.local?.startpaused ?? false,
				stream: agent.parsedCapabilities?.config?.stream?.startpaused ?? false,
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
