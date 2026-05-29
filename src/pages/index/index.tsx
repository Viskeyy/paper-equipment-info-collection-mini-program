import { View, Text, Form, Input, Picker, Button } from "@tarojs/components";
import Taro from "@tarojs/taro";
import { useState } from "react";
import "./index.scss";

type FormValues = Record<string, string | number | undefined>;
type FormattedFormValues = Record<string, string | number | number[] | undefined>;
type FormSubmitEvent = {
    detail: {
        value?: FormValues;
    };
};
type DeviceType = "diaper" | "sanitary";
type Option<Value extends string = string> = {
    label: string;
    value: Value;
};

const DEVICE_TYPE_OPTIONS: Option<DeviceType>[] = [
    { label: "纸尿裤设备", value: "diaper" },
    { label: "卫生巾设备", value: "sanitary" },
];

const DEVICE_MODEL_OPTIONS_BY_TYPE: Record<DeviceType, Option[]> = {
    diaper: [
        { label: "T025A", value: "T025A" },
        { label: "T025B", value: "T025B" },
    ],
    sanitary: [
        { label: "T017B", value: "T017B" },
        { label: "T017C", value: "T017C" },
    ],
};

const PLACEHOLDER_DATE = "请选择打印日期";
const PLACEHOLDER_TIME = "请选择打印时间";
const PLACEHOLDER_DEVICE_TYPE = "请选择设备类型";
const PLACEHOLDER_DEVICE_MODEL = "请选择设备型号";

const DEFAULT_METADATA = {
    source_ip: "127.0.0.1",
    project_name: "default",
    laboratory: "第一实验室",
    tester: "测试员一",
};

type MeasurementComponentProps = {
    field: string;
    title: string;
};

function MeasurementComponent({ field, title }: MeasurementComponentProps) {
    return (
        <View className="measurements">
            <Text>{title}</Text>
            <View className="content-list">
                <Input name={`${field}_1`} className="content" type="digit" placeholder="请输入试样一" />
                <Input name={`${field}_2`} className="content" type="digit" placeholder="请输入试样二" />
                <Input name={`${field}_3`} className="content" type="digit" placeholder="请输入试样三" />
                <Input name={`${field}_4`} className="content" type="digit" placeholder="请输入试样四" />
                <Input name={`${field}_5`} className="content" type="digit" placeholder="请输入试样五" />
            </View>
        </View>
    );
}

function getDeviceTypeValue(
    formDeviceType: string | number | undefined,
    currentDeviceType: DeviceType | undefined,
): DeviceType | undefined {
    if (formDeviceType === undefined) {
        return currentDeviceType;
    }
    return DEVICE_TYPE_OPTIONS[Number(formDeviceType)]?.value;
}

function getDeviceModelValue(
    formDeviceModel: string | number | undefined,
    currentDeviceModelIndex: number | undefined,
    deviceType: DeviceType | undefined,
): string | undefined {
    if (!deviceType) {
        return undefined;
    }

    const modelOptions = DEVICE_MODEL_OPTIONS_BY_TYPE[deviceType];
    const modelIndex = formDeviceModel === undefined ? currentDeviceModelIndex : Number(formDeviceModel);

    if (typeof modelIndex !== "number") {
        return undefined;
    }

    return modelOptions[modelIndex]?.value;
}

function getSamplingTimestamp(date: string, time: string): string | undefined {
    const hasValidDate = date !== PLACEHOLDER_DATE;
    const hasValidTime = time !== PLACEHOLDER_TIME;

    if (hasValidDate && hasValidTime) {
        return `${date}T${time}:00`;
    }

    return undefined;
}

function collectMeasurementSamples(values: FormValues, field: string): number[] {
    return Array.from({ length: 5 }, (_, index) => {
        const sampleKey = `${field}_${index + 1}`;
        return Number(values[sampleKey] || 0);
    });
}

function removeMeasurementFields(payload: FormattedFormValues, field: string): void {
    for (let i = 1; i <= 5; i++) {
        delete payload[`${field}_${i}`];
    }
}

export default function Index() {
    const [deviceTypeIndex, setDeviceTypeIndex] = useState<number>();
    const [deviceModelIndex, setDeviceModelIndex] = useState<number>();
    const [samplingDate, setSamplingDate] = useState(PLACEHOLDER_DATE);
    const [samplingTime, setSamplingTime] = useState(PLACEHOLDER_TIME);
    const [isSubmitting, setIsSubmitting] = useState(false);

    function formatFormValues(values: FormValues): FormattedFormValues {
        const baseMeasurementFields = [
            "first_absorption_time_samples",
            "second_absorption_time_samples",
            "back_seepage_samples",
        ];

        const selectedDeviceType =
            typeof deviceTypeIndex === "number" ? DEVICE_TYPE_OPTIONS[deviceTypeIndex]?.value : undefined;

        const deviceTypeValue = getDeviceTypeValue(values.device_type, selectedDeviceType);
        const deviceModelValue = getDeviceModelValue(values.device_model, deviceModelIndex, deviceTypeValue);

        const finalSamplingDate = values.sampling_date ? String(values.sampling_date) : samplingDate;
        const finalSamplingTime = values.sampling_time ? String(values.sampling_time) : samplingTime;

        const measurementFields = [...baseMeasurementFields];
        if (deviceTypeValue === "diaper") {
            measurementFields.push("third_absorption_time_samples", "permeation_samples");
        }

        const payload: FormattedFormValues = {
            ...values,
            device_type: deviceTypeValue,
            device_model: deviceModelValue,
            sampling_at: getSamplingTimestamp(finalSamplingDate, finalSamplingTime),
        };

        measurementFields.forEach((field) => {
            payload[field] = collectMeasurementSamples(values, field);
            removeMeasurementFields(payload, field);
        });

        return payload;
    }

    async function handleSubmit(event: FormSubmitEvent): Promise<void> {
        if (isSubmitting) return;
        const payload = formatFormValues(event.detail.value ?? {});
        setIsSubmitting(true);
        Taro.showLoading({ title: "保存中", mask: true });
        try {
            const response = await Taro.request({
                url: "https://zaozhi-data-api.iot.fit/ingest",
                method: "POST",
                header: {
                    "content-type": "application/json",
                },
                data: {
                    data: payload,
                    ...DEFAULT_METADATA,
                },
            });
            if (!response.data.ok) throw new Error("请求失败");
            Taro.showToast({ title: "保存成功", icon: "success" });
        } catch (error) {
            console.error("提交失败", error);
            Taro.showToast({ title: "保存失败", icon: "error" });
        } finally {
            Taro.hideLoading({ noConflict: true });
            setIsSubmitting(false);
        }
    }

    const selectedDeviceType =
        typeof deviceTypeIndex === "number" ? DEVICE_TYPE_OPTIONS[deviceTypeIndex]?.value : undefined;

    const deviceModelOptions = selectedDeviceType ? DEVICE_MODEL_OPTIONS_BY_TYPE[selectedDeviceType] : [];

    const selectedDeviceTypeLabel =
        typeof deviceTypeIndex === "number"
            ? (DEVICE_TYPE_OPTIONS[deviceTypeIndex]?.label ?? PLACEHOLDER_DEVICE_TYPE)
            : PLACEHOLDER_DEVICE_TYPE;

    const selectedDeviceModelLabel =
        typeof deviceModelIndex === "number"
            ? (deviceModelOptions[deviceModelIndex]?.label ?? PLACEHOLDER_DEVICE_MODEL)
            : PLACEHOLDER_DEVICE_MODEL;

    return (
        <View className="container">
            <Form onSubmit={handleSubmit}>
                <View className="item">
                    <Text className="label">设备类型</Text>
                    <Picker
                        name="device_type"
                        className="content"
                        mode="selector"
                        range={DEVICE_TYPE_OPTIONS}
                        rangeKey="label"
                        value={deviceTypeIndex}
                        onChange={(e) => {
                            setDeviceTypeIndex(Number(e.detail.value));
                            setDeviceModelIndex(undefined);
                        }}
                    >
                        <View className="picker">{selectedDeviceTypeLabel}</View>
                    </Picker>
                </View>
                <View className="item">
                    <Text className="label">设备型号</Text>
                    <Picker
                        name="device_model"
                        className="content"
                        mode="selector"
                        range={deviceModelOptions}
                        rangeKey="label"
                        value={deviceModelIndex}
                        disabled={deviceModelOptions.length === 0}
                        onChange={(e) => {
                            setDeviceModelIndex(Number(e.detail.value));
                        }}
                    >
                        <View className="picker">{selectedDeviceModelLabel}</View>
                    </Picker>
                </View>
                <View className="item">
                    <Text className="label">设备 ID</Text>
                    <Input name="device_id" className="content" type="text" placeholder="请输入设备 ID" />
                </View>
                <View className="item">
                    <Text className="label">样品编号</Text>
                    <Input name="sample_number" className="content" type="text" placeholder="请输入样品编号" />
                </View>
                <View className="item">
                    <Text className="label">加液次数</Text>
                    <Input name="times_of_add_liquid" className="content" type="number" placeholder="请输入加液次数" />
                </View>
                <View className="item">
                    <Text className="label">加液量</Text>
                    <Input name="amount_of_liquid" className="content" type="digit" placeholder="请输入加液量" />
                </View>
                <View className="item">
                    <Text className="label">保压时间</Text>
                    <Input name="holding_time" className="content" type="digit" placeholder="请输入保压时间" />
                </View>

                <MeasurementComponent field="first_absorption_time_samples" title="一次吸收时间" />
                <MeasurementComponent field="second_absorption_time_samples" title="二次吸收时间" />
                {selectedDeviceType === "diaper" && (
                    <>
                        <MeasurementComponent field="third_absorption_time_samples" title="三次吸收时间" />
                        <MeasurementComponent field="permeation_samples" title="渗透量" />
                    </>
                )}
                <MeasurementComponent field="back_seepage_samples" title="回渗量" />

                <View className="item">
                    <Text className="label">打印日期</Text>
                    <Picker
                        name="sampling_date"
                        className="content"
                        mode="date"
                        value={samplingDate === PLACEHOLDER_DATE ? "2026-05-26" : samplingDate}
                        onChange={(e) => {
                            setSamplingDate(e.detail.value);
                        }}
                    >
                        <View className="picker">{samplingDate}</View>
                    </Picker>
                </View>

                <View className="item">
                    <Text className="label">打印时间</Text>
                    <Picker
                        name="sampling_time"
                        className="content"
                        mode="time"
                        value={samplingTime === PLACEHOLDER_TIME ? "00:00" : samplingTime}
                        onChange={(e) => {
                            setSamplingTime(e.detail.value);
                        }}
                    >
                        <View className="picker">{samplingTime}</View>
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
