import type { PropsWithChildren } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { App, ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import { queryClient } from './query-client';

export function Providers({ children }: PropsWithChildren) {
  return (
    <ConfigProvider
      locale={zhCN}
      theme={{ token: { colorPrimary: '#175cd3', borderRadius: 6 } }}
    >
      <App>
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      </App>
    </ConfigProvider>
  );
}
