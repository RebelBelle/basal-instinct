const INPUT_VARIANTS = Object.freeze({
  password: 'password',
  select: 'select',
  text: 'text',
})

export default function Input({ children, className = '', label, variant = 'text', ...props }) {
  const controlClassName = `input-control input-${variant}`
  const fieldClassName = ['input-field', className].filter(Boolean).join(' ')

  return (
    <label className={fieldClassName}>
      <span>{label}</span>
      {variant === INPUT_VARIANTS.select ? (
        <select className={controlClassName} {...props}>
          {children}
        </select>
      ) : (
        <input className={controlClassName} type={INPUT_VARIANTS[variant]} {...props} />
      )}
    </label>
  )
}
