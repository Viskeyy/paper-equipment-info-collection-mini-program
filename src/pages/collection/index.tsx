import { View, Text, Form, Input, Picker, Button } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useEffect, useState } from "react";
import "./index.scss";

type FormValues = Record<string, string | number | undefined>;
type FormattedFormValues = Record<string, string | number | number[] | undefined>;
type FormSubmitEvent = {
    detail: {
        value?: FormValues;
    };
};
type DeviceType = "diaper" | "sanitary";
type Option<Value extends string | number = string> = {
    label: string;
    value: Value;
};

const DEVICE_TYPE_OPTIONS: Option<DeviceType>[] = [
    { label: "纸尿裤吸收性能测试仪", value: "diaper" },
    { label: "卫生巾吸收性能测试仪", value: "sanitary" },
];

const DEVICE_MODEL_OPTIONS_BY_TYPE: Record<DeviceType, Option[]> = {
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

const SAMPLE_MODEL_OPTIONS_BY_TYPE: Record<DeviceType, Option<string | number>[]> = {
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
        { label: "卫生巾", value: 0 },
        { label: "卫生裤", value: 1 },
    ],
};

const DIAPER_SAMPLE_MODEL_LIQUID_AMOUNT_MAP: Record<string, number> = {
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

const PLACEHOLDER_DATE = "请选择打印日期";
const PLACEHOLDER_TIME = "请选择打印时间";
const PLACEHOLDER_DEVICE_TYPE = "请选择设备类型";
const PLACEHOLDER_DEVICE_MODEL = "请选择设备型号";
const PLACEHOLDER_SAMPLE_MODEL = "请选择样品型号";

const DEFAULT_METADATA = {
    source_ip: "manually_entered_mini_program",
    project_name: "default",
    laboratory: "第一实验室",
    tester: Taro.getStorageSync("fullname") || "未知用户",
};

const LAST_FORM_DATA_STORAGE_KEY = "equipment-info-collection:last-form-data";

const BASE_MEASUREMENT_FIELDS = [
    "first_absorption_time_samples",
    "second_absorption_time_samples",
    "back_seepage_samples",
];
const DIAPER_EXTRA_MEASUREMENT_FIELDS = ["third_absorption_time_samples", "permeation_samples"];

type MeasurementGroupProps = {
    field: string;
    title: string;
    unit: string;
};

function MeasurementGroup({ field, title, unit }: MeasurementGroupProps) {
    const [values, setValues] = useState<string[]>(["0", "0", "0", "0", "0"]);
    return (
        <>
            <Text className="measurement-title">{title}</Text>
            {Array.from({ length: 5 }, (_, index) => (
                <View className="item" key={index}>
                    <Text className="label">试样{index + 1}</Text>
                    <View className="input-wrapper">
                        <Input
                            name={`${field}_${index + 1}`}
                            className="content"
                            type="digit"
                            placeholder={"请输入试样 " + (index + 1) + " 的" + title}
                            placeholderStyle="color: #999999"
                            value={values[index]}
                            onInput={(e) => {
                                const newValues = [...values];
                                newValues[index] = formatNumericInput(e.detail.value);
                                setValues(newValues);
                            }}
                        />
                        <Text className="suffix-unit">{unit}</Text>
                    </View>
                </View>
            ))}
        </>
    );
}

function formatNumericInput(value: string): string {
    if (value === "") return "";
    const stripped = value.replace(/^0+/, "");
    if (stripped === "") return "0";
    if (stripped.startsWith(".")) return "0" + stripped;
    return stripped;
}

function getOptionValue<Value extends string | number>(
    options: { label: string; value: Value }[],
    index: string | number | undefined,
): Value | undefined {
    const n = Number(index);
    if (Number.isNaN(n)) return undefined;
    return options[n]?.value;
}

function getOptionLabel(options: { label: string }[], index: number | undefined, placeholder: string): string {
    if (typeof index !== "number") return placeholder;
    return options[index]?.label ?? placeholder;
}

function getMeasurementFields(deviceType: string | number | undefined): string[] {
    return deviceType === "diaper"
        ? [...BASE_MEASUREMENT_FIELDS, ...DIAPER_EXTRA_MEASUREMENT_FIELDS]
        : [...BASE_MEASUREMENT_FIELDS];
}

function formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function getSamplingTimestamp(date: string, time: string): string | undefined {
    return date !== PLACEHOLDER_DATE && time !== PLACEHOLDER_TIME ? `${date}T${time}:00` : undefined;
}

function collectMeasurementSamples(values: FormValues, field: string): number[] {
    return Array.from({ length: 5 }, (_, index) => {
        const sampleKey = `${field}_${index + 1}`;
        return Number(values[sampleKey] || 0);
    });
}

type FormPickerProps = {
    label: string;
    name: string;
    range: Option<string | number>[];
    selectedIndex: number | undefined;
    displayLabel: string;
    onChange: (index: number) => void;
    disabled?: boolean;
};

function FormPicker({ label, name, range, selectedIndex, displayLabel, onChange, disabled }: FormPickerProps) {
    return (
        <View className="item">
            <Text className="label">{label}</Text>
            <Picker
                name={name}
                mode="selector"
                range={range}
                rangeKey="label"
                value={selectedIndex}
                disabled={disabled}
                onChange={(e) => onChange(Number(e.detail.value))}
            >
                <View className={`picker${typeof selectedIndex !== "number" ? " placeholder" : ""}`}>
                    <Text className="picker-text">{displayLabel}</Text>
                    <Text className="picker-arrow">▾</Text>
                </View>
            </Picker>
        </View>
    );
}

export default function Collection() {
    const [deviceTypeIndex, setDeviceTypeIndex] = useState<number>();
    const [deviceModelIndex, setDeviceModelIndex] = useState<number>();
    const [sampleModelIndex, setSampleModelIndex] = useState<number>();
    const [samplingDate, setSamplingDate] = useState(PLACEHOLDER_DATE);
    const [samplingTime, setSamplingTime] = useState(PLACEHOLDER_TIME);
    const [deviceId, setDeviceId] = useState("");
    const [sampleNumber, setSampleNumber] = useState("");
    const [timesOfAddLiquid, setTimesOfAddLiquid] = useState("2");
    const [amountOfLiquid, setAmountOfLiquid] = useState("0");
    const [holdingTime, setHoldingTime] = useState("60");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const selectedDeviceType =
        typeof deviceTypeIndex === "number" ? DEVICE_TYPE_OPTIONS[deviceTypeIndex]?.value : undefined;

    const deviceModelOptions = selectedDeviceType ? DEVICE_MODEL_OPTIONS_BY_TYPE[selectedDeviceType] : [];
    const sampleModelOptions = selectedDeviceType ? SAMPLE_MODEL_OPTIONS_BY_TYPE[selectedDeviceType] : [];

    const selectedDeviceTypeLabel = getOptionLabel(DEVICE_TYPE_OPTIONS, deviceTypeIndex, PLACEHOLDER_DEVICE_TYPE);
    const selectedDeviceModelLabel = getOptionLabel(deviceModelOptions, deviceModelIndex, PLACEHOLDER_DEVICE_MODEL);
    const selectedSampleModelLabel = getOptionLabel(sampleModelOptions, sampleModelIndex, PLACEHOLDER_SAMPLE_MODEL);

    useEffect(() => {
        try {
            const stored = Taro.getStorageSync(LAST_FORM_DATA_STORAGE_KEY);
            if (!stored) return;

            const parsed = JSON.parse(stored) as {
                device_type?: DeviceType;
                device_model?: string;
                device_id?: string;
                sample_number?: string;
            };

            if (parsed.device_type) {
                const typeIdx = DEVICE_TYPE_OPTIONS.findIndex((o) => o.value === parsed.device_type);
                if (typeIdx >= 0) {
                    setDeviceTypeIndex(typeIdx);

                    const resolvedDeviceType = DEVICE_TYPE_OPTIONS[typeIdx].value;
                    if (parsed.device_model) {
                        const modelOptions = DEVICE_MODEL_OPTIONS_BY_TYPE[resolvedDeviceType];
                        const modelIdx = modelOptions.findIndex((o) => o.value === parsed.device_model);
                        if (modelIdx >= 0) {
                            setDeviceModelIndex(modelIdx);
                        }
                    }
                }
            }

            if (parsed.device_id) setDeviceId(parsed.device_id);
            if (parsed.sample_number) setSampleNumber(parsed.sample_number);
        } catch {
            Taro.removeStorageSync(LAST_FORM_DATA_STORAGE_KEY);
        }
    }, []);

    useEffect(() => {
        if (selectedDeviceType !== "diaper") return;
        if (typeof sampleModelIndex !== "number") return;

        const sampleModelValue = SAMPLE_MODEL_OPTIONS_BY_TYPE.diaper[sampleModelIndex]?.value;
        if (sampleModelValue === undefined) return;

        const defaultAmount = DIAPER_SAMPLE_MODEL_LIQUID_AMOUNT_MAP[String(sampleModelValue)];
        if (defaultAmount === undefined) return;

        setAmountOfLiquid(String(defaultAmount));
    }, [sampleModelIndex, selectedDeviceType]);

    function formatFormValues(values: FormValues): FormattedFormValues {
        const deviceTypeValue = getOptionValue(DEVICE_TYPE_OPTIONS, values.device_type);
        const deviceModelValue = getOptionValue(deviceModelOptions, values.device_model);
        const sampleModelValue = getOptionValue(sampleModelOptions, values.sample_model);

        const finalSamplingDate = values.sampling_date ? String(values.sampling_date) : samplingDate;
        const finalSamplingTime = values.sampling_time ? String(values.sampling_time) : samplingTime;

        const measurementFields = getMeasurementFields(deviceTypeValue);

        const { sampling_date, sampling_time, ...rest } = values;
        const payload: FormattedFormValues = {
            ...rest,
            device_type: deviceTypeValue,
            device_model: deviceModelValue,
            sample_model: sampleModelValue,
            sampling_at: getSamplingTimestamp(finalSamplingDate, finalSamplingTime),
        };

        measurementFields.forEach((field) => {
            payload[field] = collectMeasurementSamples(values, field);
            for (let i = 1; i <= 5; i++) {
                delete payload[`${field}_${i}`];
            }
        });

        return payload;
    }

    function validateForm(rawValues: FormValues): string | null {
        if (typeof deviceTypeIndex !== "number") return "请选择设备类型";
        if (typeof deviceModelIndex !== "number") return "请选择设备型号";
        if (typeof sampleModelIndex !== "number") return "请选择样品型号";
        if (!deviceId.trim()) return "请输入设备 ID";
        if (!sampleNumber.trim()) return "请输入样品编号";
        if (!timesOfAddLiquid) return "请输入加液次数";
        if (!amountOfLiquid) return "请输入加液量";
        if (!holdingTime) return "请输入保压时间";
        if (samplingDate === PLACEHOLDER_DATE) return "请选择打印日期";
        if (samplingTime === PLACEHOLDER_TIME) return "请选择打印时间";

        const measurementFields = getMeasurementFields(selectedDeviceType);

        for (const field of measurementFields) {
            for (let i = 1; i <= 5; i++) {
                const val = rawValues[`${field}_${i}`];
                if (val === undefined || val === "") return "请填写必填项";
            }
        }

        return null;
    }

    async function handleSubmit(event: FormSubmitEvent): Promise<void> {
        if (isSubmitting) return;

        const rawValues = event.detail.value ?? {};
        const validationError = validateForm(rawValues);
        if (validationError) {
            Taro.showToast({ title: validationError, icon: "none" });
            return;
        }

        const payload = formatFormValues(rawValues);
        setIsSubmitting(true);
        Taro.showLoading({ title: "保存中", mask: true });
        try {
            const response = await Taro.request({
                url: "https://zaozhi-data-api.iot.fit/ingest",
                timeout: 10000,
                method: "POST",
                header: {
                    "content-type": "application/json",
                },
                data: {
                    data: payload,
                    ...DEFAULT_METADATA,
                },
            });
            if (response.statusCode < 200 || response.statusCode >= 300) throw new Error("请求失败");
            Taro.showToast({ title: "保存成功", icon: "success" });

            Taro.setStorageSync(
                LAST_FORM_DATA_STORAGE_KEY,
                JSON.stringify({
                    device_type: payload.device_type,
                    device_model: payload.device_model,
                    device_id: payload.device_id,
                    sample_number: payload.sample_number,
                }),
            );
        } catch (error) {
            console.error("提交失败", error);
            Taro.showToast({ title: "保存失败", icon: "error" });
        } finally {
            Taro.hideLoading({ noConflict: true });
            setIsSubmitting(false);
        }
    }

    return (
        <View className="container">
            <Form onSubmit={handleSubmit}>
                <FormPicker
                    label="设备名称"
                    name="device_type"
                    range={DEVICE_TYPE_OPTIONS}
                    selectedIndex={deviceTypeIndex}
                    displayLabel={selectedDeviceTypeLabel}
                    onChange={(idx) => {
                        setDeviceTypeIndex(idx);
                        setDeviceModelIndex(undefined);
                        setSampleModelIndex(undefined);
                    }}
                />
                <FormPicker
                    label="设备型号"
                    name="device_model"
                    range={deviceModelOptions}
                    selectedIndex={deviceModelIndex}
                    displayLabel={selectedDeviceModelLabel}
                    onChange={setDeviceModelIndex}
                    disabled={deviceModelOptions.length === 0}
                />
                <FormPicker
                    label="样品型号"
                    name="sample_model"
                    range={sampleModelOptions}
                    selectedIndex={sampleModelIndex}
                    displayLabel={selectedSampleModelLabel}
                    onChange={setSampleModelIndex}
                    disabled={sampleModelOptions.length === 0}
                />
                <View className="item">
                    <Text className="label">设备 ID</Text>
                    <Input
                        name="device_id"
                        className="content"
                        type="text"
                        placeholder="请输入设备 ID"
                        placeholderStyle="color: #999999"
                        value={deviceId}
                        onInput={(e) => setDeviceId(e.detail.value)}
                    />
                </View>
                <View className="item">
                    <Text className="label">样品编号</Text>
                    <Input
                        name="sample_number"
                        className="content"
                        type="text"
                        placeholder="请输入样品编号"
                        placeholderStyle="color: #999999"
                        value={sampleNumber}
                        onInput={(e) => setSampleNumber(e.detail.value)}
                    />
                </View>
                <View className="item">
                    <Text className="label">加液次数</Text>
                    <Input
                        name="times_of_add_liquid"
                        className="content"
                        type="number"
                        placeholder="请输入加液次数"
                        placeholderStyle="color: #999999"
                        value={timesOfAddLiquid}
                        onInput={(e) => setTimesOfAddLiquid(formatNumericInput(e.detail.value))}
                    />
                </View>
                <View className="item">
                    <Text className="label">加液量</Text>
                    <View className="input-wrapper">
                        <Input
                            name="amount_of_liquid"
                            className="content"
                            type="digit"
                            placeholder="请输入加液量"
                            placeholderStyle="color: #999999"
                            value={amountOfLiquid}
                            onInput={(e) => setAmountOfLiquid(formatNumericInput(e.detail.value))}
                        />
                        <Text className="suffix-unit">ml</Text>
                    </View>
                </View>
                <View className="item">
                    <Text className="label">保压时间</Text>
                    <View className="input-wrapper">
                        <Input
                            name="holding_time"
                            className="content"
                            type="digit"
                            placeholder="请输入保压时间"
                            placeholderStyle="color: #999999"
                            value={holdingTime}
                            onInput={(e) => setHoldingTime(formatNumericInput(e.detail.value))}
                        />
                        <Text className="suffix-unit">s</Text>
                    </View>
                </View>

                <MeasurementGroup field="first_absorption_time_samples" title="第一次吸收速度" unit="s" />
                <MeasurementGroup field="second_absorption_time_samples" title="第二次吸收速度" unit="s" />
                {selectedDeviceType === "diaper" && (
                    <>
                        <MeasurementGroup field="third_absorption_time_samples" title="第三次吸收速度" unit="s" />
                        <MeasurementGroup field="permeation_samples" title="渗透量" unit="g" />
                    </>
                )}
                <MeasurementGroup field="back_seepage_samples" title="回渗量" unit="g" />

                <View className="item">
                    <Text className="label">打印日期</Text>
                    <Picker
                        name="sampling_date"
                        mode="date"
                        value={samplingDate === PLACEHOLDER_DATE ? formatDate(new Date()) : samplingDate}
                        onChange={(e) => {
                            setSamplingDate(e.detail.value);
                        }}
                    >
                        <View className={`picker${samplingDate === PLACEHOLDER_DATE ? " placeholder" : ""}`}>
                            <Text className="picker-text">{samplingDate}</Text>
                            <Text className="picker-arrow">▾</Text>
                        </View>
                    </Picker>
                </View>

                <View className="item">
                    <Text className="label">打印时间</Text>
                    <Picker
                        name="sampling_time"
                        mode="time"
                        value={samplingTime === PLACEHOLDER_TIME ? "00:00" : samplingTime}
                        onChange={(e) => {
                            setSamplingTime(e.detail.value);
                        }}
                    >
                        <View className={`picker${samplingTime === PLACEHOLDER_TIME ? " placeholder" : ""}`}>
                            <Text className="picker-text">{samplingTime}</Text>
                            <Text className="picker-arrow">▾</Text>
                        </View>
                    </Picker>
                </View>

                <Button
                    className="submit-button"
                    type="primary"
                    formType="submit"
                    loading={isSubmitting}
                    disabled={isSubmitting}
                >
                    保存
                </Button>
            </Form>
        </View>
    );
}
