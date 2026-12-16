import { useEffect, useState } from 'react';
import { Button, Select, Spin } from 'antd';
import { useAssigneesQuery } from '../hooks/useAssigneesQuery';

export interface AssigneeValue {
  value: number;
  label: string;
}

export function AssigneeSelect({
  value,
  onChange,
  disabled,
}: {
  value?: AssigneeValue;
  onChange?: (value: AssigneeValue) => void;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState('');
  const [keyword, setKeyword] = useState('');

  // 防抖查询整改责任人。
  useEffect(() => {
    const timer = setTimeout(() => setKeyword(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useAssigneesQuery(keyword);
  const options =
    query.data?.pages.flatMap((p) =>
      p.items.map((person) => ({
        value: person.id,
        label: `${person.realName}（${person.employeeNo}）`,
      })),
    ) ?? [];

  // 将已选责任人补入当前搜索结果。
  if (value && !options.some((option) => option.value === value.value))
    options.unshift(value);

  return (
    <Select
      labelInValue
      showSearch
      filterOption={false}
      value={value}
      onChange={onChange}
      disabled={disabled}
      placeholder="按姓名或工号搜索责任人"
      onSearch={setSearch}
      maxLength={100}
      options={options}
      loading={query.isFetching}
      onPopupScroll={(event) => {
        const target = event.currentTarget;
        if (
          target.scrollHeight - target.scrollTop - target.clientHeight < 32 &&
          query.hasNextPage &&
          !query.isFetching
        )
          void query.fetchNextPage();
      }}
      popupRender={(menu) => (
        <>
          {menu}
          {query.isFetching && <Spin size="small" />}
          {query.isError && (
            <Button
              danger
              onClick={() =>
                void (query.isFetchNextPageError
                  ? query.fetchNextPage()
                  : query.refetch())
              }
            >
              {query.error.message}，重试
            </Button>
          )}
        </>
      )}
    />
  );
}
