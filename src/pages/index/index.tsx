import { Form, Input, Text, View, Button } from "@tarojs/components";
import Taro from "@tarojs/taro";
import "./index.scss";
import { useEffect } from "react";

type FormValues = Record<string, string | number | undefined>;
type FormSubmitEvent = {
    detail: {
        value?: FormValues;
    };
};

const USERPROFILE = [
    { username: "admin", password: "admin" },
    { username: "user", password: "user" },
    { username: "customer", password: "customer" },
];

const EXPIRE_TIME = 3 * 24 * 60 * 60 * 1000;

export default function Index() {
    const handleSubmit = (event: FormSubmitEvent) => {
        const { username, password } = event.detail.value ?? {};
        const nameStr = String(username ?? "").trim();
        const pwdStr = String(password ?? "").trim();
        const matched = USERPROFILE.some((u) => u.username === nameStr && u.password === pwdStr);
        if (matched) {
            Taro.showToast({ title: "登录成功", icon: "success", duration: 750 });
            Taro.setStorageSync("username", nameStr);
            Taro.setStorageSync("expire", Date.now() + EXPIRE_TIME);
            setTimeout(() => {
                Taro.redirectTo({ url: "/pages/collection/index" });
            }, 1500);
        } else {
            Taro.showToast({ title: "用户名或密码错误", icon: "none" });
        }
    };

    useEffect(() => {
        const expire = Taro.getStorageSync("expire");
        const username = Taro.getStorageSync("username");
        if (expire && username && Date.now() < expire) {
            Taro.redirectTo({ url: "/pages/collection/index" });
        } else {
            Taro.removeStorageSync("username");
            Taro.removeStorageSync("expire");
        }
    }, []);

    return (
        <View className="index">
            <View className="card">
                <View className="title">造纸院设备中心实验室数据采集系统</View>
                <Form onSubmit={handleSubmit}>
                    <View className="form">
                        <View className="item">
                            <Text className="label">用户名:</Text>
                            <Input className="input" name="username" placeholder="请输入用户名" />
                        </View>
                        <View className="item">
                            <Text className="label">密码:</Text>
                            <Input className="input" name="password" placeholder="请输入密码" password />
                        </View>
                    </View>
                    <Button className="footer" size="mini" formType="submit">
                        登录
                    </Button>
                </Form>
            </View>
        </View>
    );
}
