import type { ComponentPropsWithoutRef, ReactNode } from 'react'

interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children'> {
  label: ReactNode
}

export default function Checkbox({ label, ...inputProps }: CheckboxProps) {
  return (
    <label className="checkbox">
      <input {...inputProps} type="checkbox" />
      {label}
    </label>
  )
}
