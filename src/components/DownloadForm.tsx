import { updateFFmpeg } from "@/utils/ffmpeg-updater";
import { checkFFmpegVersion } from "@/utils/ffmpeg-version";
import {
  Alert,
  Button,
  Card,
  Form,
  Input,
  message,
  Progress,
  Radio,
} from "antd";
import { Download, FileAudio, Music, RefreshCw } from "lucide-react";
import React, { useEffect, useState } from "react";
import { useElectron } from "../context/ElectronContext";

export const DownloadForm: React.FC = () => {
  const [form] = Form.useForm();
  const { downloadVideo, downloadProgress, isDownloading, downloadedPath } =
    useElectron();
  const [ffmpegStatus, setFfmpegStatus] = useState<{
    checking: boolean;
    version?: { current: string; latest: string; needsUpdate: boolean };
    error?: string;
  }>({ checking: true });

  useEffect(() => {
    checkFfmpegVersion();
  }, []);

  const checkFfmpegVersion = async () => {
    try {
      setFfmpegStatus({ checking: true });
      const version = await checkFFmpegVersion();
      setFfmpegStatus({ checking: false, version });
    } catch (error) {
      setFfmpegStatus({
        checking: false,
        error: "Failed to check FFmpeg version",
      });
    }
  };

  const handleUpdateFfmpeg = async () => {
    try {
      await updateFFmpeg();
      message.success("FFmpeg updated successfully! Reloading application...");
    } catch (error) {
      message.error("Failed to update FFmpeg");
      console.error("Failed to update FFmpeg:", error);
    }
  };

  const handleSubmit = async (values: { url: string; format: string }) => {
    try {
      await downloadVideo(values.url, values.format);
    } catch (error) {
      console.error("Download failed:", error);
    }
  };

  return (
    <Card className="shadow-lg rounded-lg">
      {ffmpegStatus.version?.needsUpdate && (
        <Alert
          message="FFmpeg Update Available"
          description={
            <div className="flex items-center justify-between">
              <span>
                Current version: {ffmpegStatus.version.current}
                <br />
                Latest version: {ffmpegStatus.version.latest}
              </span>
              <Button
                type="primary"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={handleUpdateFfmpeg}
                className="ml-4"
              >
                Update FFmpeg
              </Button>
            </div>
          }
          type="info"
          showIcon
          className="mb-4"
        />
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="max-w-2xl mx-auto"
      >
        <div className="flex items-center gap-2 mb-6">
          <h2 className="text-xl font-semibold m-0">Download</h2>
        </div>

        <Form.Item
          label="Youtube video / playlist URL"
          name="url"
          rules={[
            { required: true, message: "Please input Youtube URL!" },
            { type: "url", message: "Please enter a valid URL!" },
          ]}
        >
          <Input placeholder="https://youtube.com/..." className="rounded-md" />
        </Form.Item>

        <Form.Item label="Audio Format" name="format" initialValue="m4a">
          <Radio.Group className="space-x-4">
            <Radio value="mp3">
              <span className="flex items-center gap-1">
                <Music className="w-4 h-4" />
                MP3
              </span>
            </Radio>
            <Radio value="wav">
              <span className="flex items-center gap-1">
                <FileAudio className="w-4 h-4" />
                WAV
              </span>
            </Radio>
            <Radio value="m4a">
              <span className="flex items-center gap-1">
                <FileAudio className="w-4 h-4" />
                M4A
              </span>
            </Radio>
          </Radio.Group>
        </Form.Item>

        <Form.Item>
          <Button
            type="primary"
            htmlType="submit"
            className="w-full md:w-auto hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            loading={isDownloading}
            disabled={isDownloading}
          >
            <Download className="w-4 h-4" />
            {isDownloading ? "Downloading..." : "Download"}
          </Button>
        </Form.Item>

        {isDownloading && (
          <Progress percent={downloadProgress} status="active" />
        )}

        {downloadedPath && (
          <div className="mt-4 p-4 bg-green-50 text-green-700 rounded-md">
            Download complete! File saved to: {downloadedPath}
          </div>
        )}
      </Form>
    </Card>
  );
};
