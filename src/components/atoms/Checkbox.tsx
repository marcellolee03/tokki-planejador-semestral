import type { ComponentPropsWithoutRef, ReactNode } from 'react'

type LabelProps = Omit<ComponentPropsWithoutRef<'label'>, 'children' | 'className'> & Record<`data-${string}`, unknown>

interface CheckboxProps extends Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children' | 'className'> {
  label: ReactNode
  className?: string
  labelProps?: LabelProps
}

export default function Checkbox({ label, className, labelProps, ...inputProps }: CheckboxProps) {
  return (
    <label {...labelProps} className={className ? `checkbox ${className}` : 'checkbox'}>
      <input {...inputProps} type="checkbox" />
      {label}
    </label>
  )
}
