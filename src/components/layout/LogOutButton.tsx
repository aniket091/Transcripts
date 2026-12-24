export function LogOutButton() {
  return (
    <form action="/auth/logout" method="post">
      <button className="discord-button quiet" type="submit">
        Log out
      </button>
    </form>
  );
}
