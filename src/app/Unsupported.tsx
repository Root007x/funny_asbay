/** Shown when the browser cannot draw the game. */
export function Unsupported() {
  return (
    <main className="menu">
      <div className="card panel" role="alert">
        <h1>APA ASHBE!</h1>
        <p>This browser cannot show 3D graphics. Please try a newer browser, or turn on hardware acceleration.</p>
      </div>
    </main>
  );
}
