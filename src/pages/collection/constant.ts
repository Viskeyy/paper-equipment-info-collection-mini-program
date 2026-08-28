import Taro from "@tarojs/taro";

export type FormValues = Record<string, string | number | undefined>;
export type FormattedFormValues = Record<string, string | number | number[] | undefined>;
export type FormSubmitEvent = {
    detail: {
        value?: FormValues;
    };
};
export type DeviceType = "diaper" | "sanitary";
export type Option<Value extends string | number = string> = {
    label: string;
    value: Value;
};

export const DEVICE_TYPE_OPTIONS: Option<DeviceType>[] = [
    { label: "纸尿裤吸收性能测试仪", value: "diaper" },
    { label: "吸收速度测试仪", value: "sanitary" },
];

export const DEVICE_MODEL_OPTIONS_BY_TYPE: Record<DeviceType, Option[]> = {
    diaper: [
        { label: "T 025A", value: "T 025A" },
        { label: "T 025B", value: "T 025B" },
        { label: "T 025C", value: "T 025C" },
    ],
    sanitary: [
        { label: "T 017A", value: "T 017A" },
        { label: "T 017B", value: "T 017B" },
        { label: "T 017C", value: "T 017C" },
    ],
};

export const SAMPLE_MODEL_OPTIONS_BY_TYPE: Record<DeviceType, Option<string | number>[]> = {
    diaper: [
        { label: "NB-尿裤", value: "0" },
        { label: "S-尿裤", value: "1" },
        { label: "M-尿裤", value: "2" },
        { label: "L-尿裤", value: "3" },
        { label: "XL-尿裤", value: "4" },
        { label: "XXL-尿裤", value: "5" },
        { label: "成人中度-尿裤", value: "6" },
        { label: "成人重度-尿裤", value: "7" },
        { label: "NB-尿片", value: "8" },
        { label: "S-尿片", value: "9" },
        { label: "M-尿片", value: "10" },
        { label: "L-尿片", value: "11" },
        { label: "XL-尿片", value: "12" },
        { label: "XXL-尿片", value: "13" },
        { label: "成人中度-尿片", value: "14" },
        { label: "成人重度-尿片", value: "15" },
    ],
    sanitary: [
        { label: "卫生巾", value: '0' },
        { label: "卫生裤", value: '1' },
    ],
};

export const DIAPER_SAMPLE_MODEL_LIQUID_AMOUNT_MAP: Record<string, number> = {
    "0": 40,
    "1": 40,
    "2": 60,
    "3": 80,
    "4": 80,
    "5": 80,
    "6": 100,
    "7": 150,
    "8": 30,
    "9": 30,
    "10": 40,
    "11": 50,
    "12": 50,
    "13": 50,
    "14": 70,
    "15": 100,
};

export const PLACEHOLDER_DEVICE_TYPE = "请选择设备类型";
export const PLACEHOLDER_DEVICE_MODEL = "请选择设备型号";
export const PLACEHOLDER_SAMPLE_MODEL = "请选择样品型号";

export const DEFAULT_METADATA = {
    source_ip: "manually_entered_mini_program",
    project_name: "default",
    laboratory: "第一实验室",
    tester: Taro.getStorageSync("fullname") || "未知用户",
};

export const LAST_FORM_DATA_STORAGE_KEY = "equipment-info-collection:last-form-data";

export const BASE_MEASUREMENT_FIELDS = [
    "first_absorption_time_samples",
    "second_absorption_time_samples",
    "back_seepage_samples",
];
export const DIAPER_EXTRA_MEASUREMENT_FIELDS = ["third_absorption_time_samples", "permeation_samples"];

export type MeasurementGroupProps = {
    field: string;
    title: string;
    unit: string;
    isLast?: boolean;
};

export type FormPickerProps = {
    label: string;
    name: string;
    range: Option<string | number>[];
    selectedIndex: number | undefined;
    displayLabel: string;
    onChange: (index: number) => void;
    disabled?: boolean;
};

export function formatNumericInput(value: string): string {
    if (value === "") return "";
    const stripped = value.replace(/^0+/, "");
    if (stripped === "") return "0";
    if (stripped.startsWith(".")) return "0" + stripped;
    return stripped;
}

export function getOptionValue<Value extends string | number>(
    options: { label: string; value: Value }[],
    index: string | number | undefined,
): Value | undefined {
    const n = Number(index);
    if (Number.isNaN(n)) return undefined;
    return options[n]?.value;
}

export function getOptionLabel(options: { label: string }[], index: number | undefined, placeholder: string): string {
    if (typeof index !== "number") return placeholder;
    return options[index]?.label ?? placeholder;
}

export function getMeasurementFields(deviceType: string | number | undefined): string[] {
    return deviceType === "diaper"
        ? [...BASE_MEASUREMENT_FIELDS, ...DIAPER_EXTRA_MEASUREMENT_FIELDS]
        : [...BASE_MEASUREMENT_FIELDS];
}

export function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

export function formatTime(date: Date): string {
    const hours = String(date.getHours()).padStart(2, "0");
    const minutes = String(date.getMinutes()).padStart(2, "0");
    return `${hours}:${minutes}`;
}

export function getSamplingTimestamp(date: string, time: string): string {
    return `${date}T${time}:00`;
}

export function collectMeasurementSamples(values: FormValues, field: string): number[] {
    return Array.from({ length: 5 }, (_, index) => {
        const sampleKey = `${field}_${index + 1}`;
        return Number(values[sampleKey] || 0);
    });
}
