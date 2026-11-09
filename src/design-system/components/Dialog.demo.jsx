import { useState } from 'react';
import Button from '../../components/Button.jsx';
import Dialog from '../../components/Dialog.jsx';

export const name = 'Dialog';
export const description =
  'A modal dialog. The confirm variant phrases its title as a question and answers it with equal-width No and Yes buttons. Choose Open Dialog to preview it; Yes simulates a short action, and nothing is changed.';

export default function DialogDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Open Dialog
      </Button>
      <Dialog
        open={open}
        title="Disconnect Pump?"
        onCancel={() => setOpen(false)}
        onConfirm={async () => {
          await new Promise((resolve) => window.setTimeout(resolve, 600));
          setOpen(false);
        }}>
        <p>
          This forgets your Nightscout details. You’ll need to add your pump
          again.
        </p>
      </Dialog>
    </>
  );
}
