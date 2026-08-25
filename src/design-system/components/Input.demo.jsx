import Input from '../../components/Input.jsx'

export const name = 'Input'
export const description = 'Pairs a visible label with a text, password, or select control using the app’s shared form styling.'

export default function InputDemo() {
  return (
    <div className="demo-grid-3">
      <Input label="Text input" placeholder="Enter text" />
      <Input label="Password input" placeholder="Enter password" variant="password" />
      <Input defaultValue="" label="Select input" variant="select">
        <option disabled value="">
          Choose an option
        </option>
        <option value="one">Option one</option>
        <option value="two">Option two</option>
      </Input>
    </div>
  )
}
