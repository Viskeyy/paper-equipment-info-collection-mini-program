import { useEffect, useState } from "react";
import { Button, Form, Input, Picker, Text, View } from "@tarojs/components";
import Taro from "@tarojs/taro";
import "./index.scss";
import {
    type DeviceType,
    type FormPickerProps,
    type FormSubmitEvent,
    type FormValues,
    type FormattedFormValues,
    type MeasurementGroupProps,
    DEFAULT_METADATA,
    DEVICE_MODEL_OPTIONS_BY_TYPE,
    DEVICE_TYPE_OPTIONS,
    DIAPER_SAMPLE_MODEL_LIQUID_AMOUNT_MAP,
    LAST_FORM_DATA_STORAGE_KEY,
    PLACEHOLDER_DATE,
    PLACEHOLDER_DEVICE_MODEL,
    PLACEHOLDER_DEVICE_TYPE,
    PLACEHOLDER_SAMPLE_MODEL,
    PLACEHOLDER_TIME,
    SAMPLE_MODEL_OPTIONS_BY_TYPE,
    collectMeasurementSamples,
    formatDate,
    formatNumericInput,
    getMeasurementFields,
    getOptionLabel,
    getOptionValue,
    getSamplingTimestamp,
} from "./constant";

function MeasurementGroup({ field, title, unit, isLast }: MeasurementGroupProps) {
    const [values, setValues] = useState<string[]>(["0", "0", "0", "0", "0"]);
    return (
        <View className="measurements">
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

            {isLast ? null : <View className="divider" />}
        </View>
    );
}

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
        if (selectedDeviceType === "sanitary") {
            setAmountOfLiquid("5");
        } else {
            setAmountOfLiquid("0");
        }
    }, [selectedDeviceType]);

    useEffect(() => {
        if (selectedDeviceType === "diaper") {
            if (typeof sampleModelIndex !== "number") return;
            const sampleModelValue = SAMPLE_MODEL_OPTIONS_BY_TYPE.diaper[sampleModelIndex]?.value;
            if (sampleModelValue === undefined) return;
            const defaultAmount = DIAPER_SAMPLE_MODEL_LIQUID_AMOUNT_MAP[String(sampleModelValue)];
            if (defaultAmount === undefined) return;
            setAmountOfLiquid(String(defaultAmount));
            return;
        }
    }, [sampleModelIndex]);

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
        if (samplingDate === PLACEHOLDER_DATE) return "请选择上传日期";
        if (samplingTime === PLACEHOLDER_TIME) return "请选择上传时间";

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

    function handleLogout() {
        Taro.showModal({
            title: "退出登录",
            content: "确定要退出当前账号吗?",
            confirmText: "确定",
            cancelText: "取消",
            confirmColor: "#1677ff",
            success: (res) => {
                if (res.confirm) {
                    Taro.removeStorageSync("fullname");
                    Taro.removeStorageSync("expire");
                    Taro.redirectTo({ url: "/pages/index/index" });
                }
            },
        });
    }

    return (
        <View className="container">
            <Form onSubmit={handleSubmit}>
                <View className="info-col">
                    <View>填报人</View>
                    <View className="info-content">
                        <View>{Taro.getStorageSync("fullname") || ""}</View>
                        <Button className="logout-button" onClick={handleLogout}>
                            退出登录
                        </Button>
                    </View>
                </View>

                <View className="group-card">
                    <View className="section">
                        <Text className="section-text">设备信息</Text>
                    </View>

                    <View className="content">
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
                    </View>
                </View>

                <View className="group-card">
                    <View className="section">
                        <Text className="section-text">样本信息与实验参数</Text>
                    </View>

                    <View className="content">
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
                        <View className="item">
                            <Text className="label">上传日期</Text>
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
                            <Text className="label">上传时间</Text>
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
                    </View>
                </View>

                <View className="group-card">
                    <View className="section">
                        <Text className="section-text"> 检测结果</Text>
                    </View>

                    <View className="content">
                        <MeasurementGroup field="first_absorption_time_samples" title="第一次吸收速度" unit="s" />
                        <MeasurementGroup field="second_absorption_time_samples" title="第二次吸收速度" unit="s" />
                        {selectedDeviceType === "diaper" && (
                            <>
                                <MeasurementGroup
                                    field="third_absorption_time_samples"
                                    title="第三次吸收速度"
                                    unit="s"
                                />
                                <MeasurementGroup field="permeation_samples" title="渗漏量" unit="g" />
                            </>
                        )}
                        <MeasurementGroup field="back_seepage_samples" title="回渗量" unit="g" isLast />
                    </View>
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
