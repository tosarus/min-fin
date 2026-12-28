import React, { useRef } from 'react';
import { Button } from 'antd';

interface OpenFileButtonProps {
  children: React.ReactNode;
  accept?: string;
  icon?: React.ReactNode;
  /** In bytes. Larger files aren't read, because that could freeze the browser. */
  maxSize: number;
  onText: (result: string) => void;
  onTooLarge: () => void;
}

export const OpenFileButton = ({ children, accept, icon, maxSize, onText, onTooLarge }: OpenFileButtonProps) => {
  const input = useRef<HTMLInputElement>(null);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();

    const file = e.target.files?.[0];
    if (file && file.size > maxSize) {
      onTooLarge();
    } else if (file) {
      const reader = new FileReader();
      reader.onload = () => onText(reader.result as string);
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  return (
    <>
      <Button icon={icon} onClick={() => input.current?.click()}>
        {children}
      </Button>
      <input ref={input} onChange={handleFileInput} accept={accept} type="file" hidden />
    </>
  );
};
