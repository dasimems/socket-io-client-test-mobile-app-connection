import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Alert,
  StyleSheet
} from "react-native";
import { io, Socket } from "socket.io-client";
import axios from "axios";

interface LogEntry {
  timestamp: string;
  message: string;
}

const axiosInstance = axios.create({
  baseURL: "http://192.168.0.190:3333/v1"
});

export default function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [socketUrl, setSocketUrl] = useState("");
  const [eventName, setEventName] = useState("");
  const [messageToSend, setMessageToSend] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const scrollViewRef = useRef<ScrollView | null>(null);

  const log = useCallback((msg: string) => {
    setLogs((prev) => [
      ...prev,
      { timestamp: new Date().toLocaleTimeString(), message: msg }
    ]);
  }, []);

  const stringify = (data: any): string => {
    try {
      return typeof data === "string" ? data : JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
  };

  const handleLogin = async () => {
    try {
      const res = await axiosInstance.post("/auth/login/user", {
        email,
        password
      });
      const accessToken = res.data?.data?.accessToken;
      setToken(accessToken);
      log(`Login successful:\n${stringify(res.data)}`);

      const userRes = await axiosInstance.get("/user", {
        headers: {
          Authorization: `Bearer ${accessToken}`
        }
      });

      log(`User Details:\n${stringify(userRes.data)}`);
    } catch (err: any) {
      log(`Login failed:\n${stringify(err.response?.data || err.message)}`);
    }
  };

  const connectSocket = () => {
    if (socketRef.current) {
      socketRef.current.disconnect();
    }

    const socket = io(socketUrl, {
      extraHeaders: {
        Authorization: `Bearer ${token}`
      }
    });

    socket.on("connect", () => {
      log(`Socket connected with ID: ${socket.id}`);
    });

    socket.on("disconnect", () => {
      log(`Socket disconnected`);
    });

    socket.onAny((event, data) => {
      log(`Received [${event}]:\n${stringify(data)}`);
    });

    socketRef.current = socket;
  };

  const sendMessage = () => {
    if (!eventName.trim()) {
      Alert.alert("Please enter event name");
      return;
    }
    try {
      const json = JSON.parse(messageToSend);
      socketRef.current?.emit(eventName, json);
      log(`Sent [${eventName}]:\n${stringify(json)}`);
    } catch (e: any) {
      Alert.alert("Invalid JSON", e.message);
    }
  };

  useEffect(() => {
    return () => {
      socketRef.current?.disconnect();
    };
  }, []);

  useEffect(() => {
    scrollViewRef.current?.scrollToEnd({ animated: true });
  }, [logs]);

  return (
    <View style={{ flex: 1, padding: 20, backgroundColor: "#1a1a1a" }}>
      <ScrollView>
        <Text style={{ fontSize: 22, fontWeight: "bold", color: "white" }}>
          WebSocket + Login Tester
        </Text>

        {/* Login Form */}
        <TextInput
          placeholder="Email"
          placeholderTextColor="#aaa"
          style={styles.input}
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          placeholder="Password"
          placeholderTextColor="#aaa"
          style={styles.input}
          value={password}
          secureTextEntry
          onChangeText={setPassword}
        />
        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Login</Text>
        </TouchableOpacity>

        {/* Socket Connect */}
        {token ? (
          <>
            <TextInput
              placeholder="Socket.IO Server URL"
              placeholderTextColor="#aaa"
              style={styles.input}
              value={socketUrl}
              onChangeText={setSocketUrl}
            />
            <TouchableOpacity style={styles.button} onPress={connectSocket}>
              <Text style={styles.buttonText}>Connect Socket</Text>
            </TouchableOpacity>

            {/* Send Event */}
            <TextInput
              placeholder="Event Name"
              placeholderTextColor="#aaa"
              style={styles.input}
              value={eventName}
              onChangeText={setEventName}
            />
            <TextInput
              placeholder="Message (as JSON)"
              placeholderTextColor="#aaa"
              style={[styles.input, { height: 100 }]}
              value={messageToSend}
              onChangeText={setMessageToSend}
              multiline
            />
            <TouchableOpacity style={styles.button} onPress={sendMessage}>
              <Text style={styles.buttonText}>Send Event</Text>
            </TouchableOpacity>
          </>
        ) : null}

        <TouchableOpacity
          style={[styles.button, { backgroundColor: "darkred" }]}
          onPress={() => setLogs([])}
        >
          <Text style={styles.buttonText}>Clear Logs</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Log Area */}
      <ScrollView
        ref={scrollViewRef}
        style={{
          flex: 1,
          marginTop: 20,
          borderColor: "#444",
          borderWidth: 1,
          padding: 10,
          backgroundColor: "#000"
        }}
      >
        {logs.map((log, idx) => (
          <Text key={idx} style={{ color: "#ddd", marginBottom: 10 }}>
            <Text style={{ color: "#888" }}>{log.timestamp}</Text> —{" "}
            {log.message}
          </Text>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderColor: "#666",
    borderWidth: 1,
    borderRadius: 6,
    padding: 10,
    color: "#fff",
    marginTop: 10
  },
  button: {
    backgroundColor: "#007bff",
    padding: 12,
    marginTop: 10,
    borderRadius: 6,
    alignItems: "center"
  },
  buttonText: {
    color: "#fff",
    fontWeight: "600"
  }
});
