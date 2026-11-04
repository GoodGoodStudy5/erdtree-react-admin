import { InputNumber } from 'antd';

/**
 * 数值区间: 一格装两端, 合成一项才是一件事.
 * @param props - 表单注入的受控值与回调
 */
export function NumberRange(props: {
  value?: [number | undefined, number | undefined];
  onChange?: (value: [number | undefined, number | undefined]) => void;
}) {
  const { value = [undefined, undefined], onChange } = props;

  return (
    <div className="flex items-center gap-6px">
      <InputNumber
        placeholder="下限"
        value={value[0]}
        onChange={(next) => onChange?.([next ?? undefined, value[1]])}
      />
      <span className="text-muted">~</span>
      <InputNumber
        placeholder="上限"
        value={value[1]}
        onChange={(next) => onChange?.([value[0], next ?? undefined])}
      />
    </div>
  );
}
