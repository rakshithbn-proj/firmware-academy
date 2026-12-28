"use client";

/** A submit button for a server-rendered form that asks before it submits. */
export function ConfirmSubmit({ message, ...props }: { message: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="submit"
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
      {...props}
    />
  );
}
