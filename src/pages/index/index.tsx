import { View, Text, Form, Input, Picker } from "@tarojs/components";
import { useState } from "react";
import "./index.scss";

type FormValues = Record<string, string | number | undefined>;
type FormattedFormValues = Record<string, string | number | number[] | undefined>;

const MeasurementComponent = ({ field, title }: { field: string; title: string }) => (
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

export default function Index() {
    const [deviceTypeIndex, setDeviceTypeIndex] = useState<number>();
    const [deviceModelIndex, setDeviceModelIndex] = useState<number>();
    const [samplingDate, setSamplingDate] = useState("请选择打印日期");
    const [samplingTime, setSamplingTime] = useState("请选择打印时间");

    const deviceTypesOptions = [
        { label: "纸尿裤设备", value: "diaper" },
        { label: "卫生巾设备", value: "sanitary" },
    ];
    const diaperDeviceModelOptions = [
        { label: "T025A", value: "T025A" },
        { label: "T025B", value: "T025B" },
    ];
    const sanitaryDeviceModelOptions = [
        { label: "T017B", value: "T017B" },
        { label: "T017C", value: "T017C" },
    ];

    const formatFormValues = (values: FormValues) => {
        const measurementFields: string[] = [
            "first_absorption_time_samples",
            "second_absorption_time_samples",
            "back_seepage_samples",
        ];

        const selectedDeviceTypeValue =
            values.device_type === undefined
                ? selectedDeviceType
                : deviceTypesOptions[Number(values.device_type)]?.value;

        if (selectedDeviceTypeValue === "diaper") {
            measurementFields.push("third_absorption_time_samples", "permeation_samples");
        }

        let currentDeviceModelOptions: { label: string; value: string }[] = [];

        if (selectedDeviceTypeValue === "diaper") {
            currentDeviceModelOptions = diaperDeviceModelOptions;
        }

        if (selectedDeviceTypeValue === "sanitary") {
            currentDeviceModelOptions = sanitaryDeviceModelOptions;
        }

        let selectedDeviceModelValue: string | undefined;

        if (values.device_model === undefined) {
            if (typeof deviceModelIndex === "number") {
                selectedDeviceModelValue = currentDeviceModelOptions[deviceModelIndex]?.value;
            }
        } else {
            selectedDeviceModelValue = currentDeviceModelOptions[Number(values.device_model)]?.value;
        }

        const payload: FormattedFormValues = {
            ...values,
            device_type: selectedDeviceTypeValue,
            device_model: selectedDeviceModelValue,
            sampling_at:
                samplingDate !== "请选择打印日期" && samplingTime !== "请选择打印时间"
                    ? `${samplingDate}T${samplingTime}:00`
                    : undefined,
        };

        measurementFields.forEach((field) => {
            payload[field] = Array.from({ length: 5 }, (_, index) => Number(values[`${field}_${index + 1}`] || 0));

            Array.from({ length: 5 }, (_, index) => {
                delete payload[`${field}_${index + 1}`];
                return null;
            });
        });

        return payload;
    };

    const selectedDeviceType =
        typeof deviceTypeIndex === "number" ? deviceTypesOptions[deviceTypeIndex]?.value : undefined;

    let deviceModelOptions: { label: string; value: string }[] = [];

    if (selectedDeviceType === "diaper") {
        deviceModelOptions = diaperDeviceModelOptions;
    }

    if (selectedDeviceType === "sanitary") {
        deviceModelOptions = sanitaryDeviceModelOptions;
    }

    const selectedDeviceTypeLabel =
        typeof deviceTypeIndex === "number" ? deviceTypesOptions[deviceTypeIndex]?.label : "请选择设备类型";

    const selectedDeviceModelLabel =
        typeof deviceModelIndex === "number" ? deviceModelOptions[deviceModelIndex]?.label : "请选择设备型号";

    console.log(
        formatFormValues({
            device_type: deviceTypeIndex,
            device_model: deviceModelIndex,
        }),
    );

    return (
        <View className="container">
            <Form>
                <View className="index">
                    <Text className="label">设备类型</Text>
                    <Picker
                        name="device_type"
                        className="content"
                        mode="selector"
                        range={deviceTypesOptions}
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
                <View className="index">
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
                <View className="index">
                    <Text className="label">设备 ID</Text>
                    <Input name="device_id" className="content" type="text" placeholder="请输入设备 ID" />
                </View>
                <View className="index">
                    <Text className="label">样品编号</Text>
                    <Input name="sample_number" className="content" type="text" placeholder="请输入样品编号" />
                </View>
                <View className="index">
                    <Text className="label">加液次数</Text>
                    <Input name="times_of_add_liquid" className="content" type="number" placeholder="请输入加液次数" />
                </View>
                <View className="index">
                    <Text className="label">加液量</Text>
                    <Input name="amount_of_liquid" className="content" type="digit" placeholder="请输入加液量" />
                </View>
                <View className="index">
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

                <View className="index">
                    <Text className="label">打印日期</Text>
                    <Picker
                        name="sampling_date"
                        className="content"
                        mode="date"
                        value={samplingDate === "请选择打印日期" ? "2026-05-26" : samplingDate}
                        onChange={(e) => {
                            setSamplingDate(e.detail.value);
                        }}
                    >
                        <View className="picker">{samplingDate}</View>
                    </Picker>
                </View>

                <View className="index">
                    <Text className="label">打印时间</Text>
                    <Picker
                        name="sampling_time"
                        className="content"
                        mode="time"
                        value={samplingTime === "请选择打印时间" ? "00:00" : samplingTime}
                        onChange={(e) => {
                            setSamplingTime(e.detail.value);
                        }}
                    >
                        <View className="picker">{samplingTime}</View>
                    </Picker>
                </View>
            </Form>
        </View>
    );
}
