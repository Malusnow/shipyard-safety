import { HealthCard } from './features/health/components/HealthCard';
import { useHealth } from './features/health/hooks/useHealth';

function App() {
  const {
    data,
    isFetching,
    error,
    refetch,
  } = useHealth();

  return (
    <main style={{ padding: 40 }}>
      <HealthCard
        loading={isFetching}
        connected={data?.database === 'connected'}
        error={error?.message}
        onCheck={() => {
          void refetch();
        }}
      />
    </main>
  );
}

export default App;
