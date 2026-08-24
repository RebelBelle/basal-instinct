const VARIANTS = Object.freeze({
  primary: 'button-primary',
  secondary: 'button-secondary',
})

export default function Button({ variant, className = '', type = 'button', children, ...props }) {
  const classNames = ['button', VARIANTS[variant], className].filter(Boolean).join(' ')

  return (
    <button className={classNames} type={type} {...props}>
      {children}
    </button>
  )
}
