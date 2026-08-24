import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import Button from '../../components/Button.jsx'
import Dropdown from '../../components/Dropdown.jsx'

export const name = 'Dropdown'

const OPTION_DEFINITIONS = Object.freeze([
  { id: 'view', icon: 'Search', label: 'View' },
  { id: 'edit', icon: 'Pencil', label: 'Edit' },
  { id: 'add', icon: 'Plus', label: 'Add' },
  { id: 'delete', icon: 'Trash', label: 'Delete' },
])

export default function DropdownDemo() {
  const [openMenus, setOpenMenus] = useState({ left: true, right: true })
  const options = OPTION_DEFINITIONS.map((option) => ({
    ...option,
  }))

  function toggleMenu(alignment) {
    setOpenMenus((current) => ({ ...current, [alignment]: !current[alignment] }))
  }

  return (
    <>
      <div className="dropdown-demo-grid">
        <div className="dropdown-demo-example">
          <h4>Right aligned</h4>
          <div className="dropdown-demo-anchor dropdown-demo-anchor-right">
            <Button
              aria-expanded={openMenus.right}
              aria-haspopup="menu"
              onClick={() => toggleMenu('right')}
              variant="secondary"
            >
              Open menu <ChevronDown aria-hidden="true" size={16} />
            </Button>
            {openMenus.right && <Dropdown options={options} />}
          </div>
        </div>

        <div className="dropdown-demo-example">
          <h4>Left aligned</h4>
          <div className="dropdown-demo-anchor dropdown-demo-anchor-left">
            <Button
              aria-expanded={openMenus.left}
              aria-haspopup="menu"
              onClick={() => toggleMenu('left')}
              variant="secondary"
            >
              Open menu <ChevronDown aria-hidden="true" size={16} />
            </Button>
            {openMenus.left && <Dropdown align="left" options={options} />}
          </div>
        </div>
      </div>
    </>
  )
}
