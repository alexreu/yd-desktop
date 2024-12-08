import { Layout, Typography } from "antd";
import React from "react";
import { DownloadForm } from "./components/DownloadForm";
import { ElectronProvider } from "./context/ElectronContext";

const { Header, Content } = Layout;
const { Title } = Typography;

export const App: React.FC = () => {
  return (
    <ElectronProvider>
      <Layout className="min-h-screen font-main">
        <Header className="flex items-center justify-center bg-white shadow-md">
          <div className="flex items-center gap-3">
            <Title level={2} className="m-0 font-main">
              Youtube Sounds Downloader
            </Title>
          </div>
        </Header>
        <Content className="p-6 bg-slate-50">
          <div className="max-w-4xl mx-auto">
            <DownloadForm />
          </div>
        </Content>
      </Layout>
    </ElectronProvider>
  );
};
