<script lang="ts">
	const year = new Date().getFullYear();
</script>

<footer>
	<div id="footercontent">
		<div id="copyright">
			<p id="footertitle"><svg class="fa-code" viewBox="0 0 640 512" fill="currentColor" aria-hidden="true"><path d="M278.9 511.5l-61-17.7c-6.4-1.8-10-8.5-8.2-14.9L346.2 8.7c1.8-6.4 8.5-10 14.9-8.2l61 17.7c6.4 1.8 10 8.5 8.2 14.9L293.8 503.3c-1.9 6.4-8.5 10.1-14.9 8.2zm-114-112.2l43.5-46.4c4.6-4.9 4.3-12.7-.8-17.2L117 256l90.6-79.7c5.1-4.5 5.5-12.3.8-17.2l-43.5-46.4c-4.5-4.8-12.1-5.1-17-.5L3.8 247.2c-5.1 4.7-5.1 12.8 0 17.5l144.1 135.1c4.9 4.6 12.5 4.4 17-.5zm327.2.6l144.1-135.1c5.1-4.7 5.1-12.8 0-17.5L492.1 112.1c-4.8-4.5-12.4-4.3-17 .5L431.6 159c-4.6 4.9-4.3 12.7.8 17.2L523 256l-90.6 79.7c-5.1 4.5-5.5 12.3-.8 17.2l43.5 46.4c4.5 4.9 12.1 5.1 17 .6z"></path></svg> Wokis</p>
			<p>Wokis' website <svg class="fa-code" viewBox="0 0 640 512" fill="currentColor" aria-hidden="true"><path d="M278.9 511.5l-61-17.7c-6.4-1.8-10-8.5-8.2-14.9L346.2 8.7c1.8-6.4 8.5-10 14.9-8.2l61 17.7c6.4 1.8 10 8.5 8.2 14.9L293.8 503.3c-1.9 6.4-8.5 10.1-14.9 8.2zm-114-112.2l43.5-46.4c4.6-4.9 4.3-12.7-.8-17.2L117 256l90.6-79.7c5.1-4.5 5.5-12.3.8-17.2l-43.5-46.4c-4.5-4.8-12.1-5.1-17-.5L3.8 247.2c-5.1 4.7-5.1 12.8 0 17.5l144.1 135.1c4.9 4.6 12.5 4.4 17-.5zm327.2.6l144.1-135.1c5.1-4.7 5.1-12.8 0-17.5L492.1 112.1c-4.8-4.5-12.4-4.3-17 .5L431.6 159c-4.6 4.9-4.3 12.7.8 17.2L523 256l-90.6 79.7c-5.1 4.5-5.5 12.3-.8 17.2l43.5 46.4c4.5 4.9 12.1 5.1 17 .6z"></path></svg> with <svg class="fa-heart" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M462.3 62.6C407.5 15.9 326 24.3 275.7 76.2L256 96.5l-19.7-20.3C186.1 24.3 104.5 15.9 49.7 62.6c-62.8 53.6-66.1 149.8-9.9 207.9l193.5 199.8c12.5 12.9 32.8 12.9 45.3 0l193.5-199.8c56.3-58.1 53-154.3-9.8-207.9z"></path></svg> by Wokis.</p>
			<p>Copyright © 2020 - {year} Wokis</p>
			<p><a href="https://github.com/Wikijito7/wokis.es">I'm open source!</a></p>
		</div>
		<div>
			<p><b>Links</b></p>
			<ul>
				<li><a href="/">Home</a></li>
				<li><a href="/about">About me</a></li>
				<li><a href="/projects">Projects</a></li>
				<li><a href="mailto:wokis@wokis.es">Contact me</a></li>
				<li><a href="https://github.com/Wikijito7">Github</a></li>
			</ul>
		</div>
		<div>
			<p><b>Wokis' websites</b></p>
			<ul>
				<li><a href="https://wokis.es" aria-current="page"><b>Wokis</b></a></li>
				<li><a href="https://ecibot.wokis.es">ECIBot</a></li>
				<li><a href="https://finance.wokis.es">Project Finance</a></li>
				<li><a href="https://projectalpha.es">Project Alpha</a></li>
			</ul>
		</div>
	</div>
</footer>

<style>
	footer {
		background: #1b1f24;
		display: flex;
		width: 100%;
		flex-flow: column;
		justify-content: center;
		align-items: center;
		color: #fdfdfd;
		text-align: left;
		padding: 0;
		font-size: 1em;
		margin-top: auto;
		margin-bottom: 0;
	}

	#footercontent {
		width: 100%;
		max-width: 1360px;
		padding: 2em 0;
		display: flex;
		flex-flow: row wrap;
		justify-content: space-between;
		margin: 0 auto;
	}

	#footercontent div {
		padding: 1.5em;
	}

	#footertitle {
		font-weight: 800;
		font-size: 1.2em;
		margin-bottom: 0.5em;
	}

	#footertitle :global(.fa-code) {
		margin-right: 0.25rem;
	}

	p {
		font-size: 1em;
		margin: 0;
	}

	ul {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	li {
		margin: 0.25em 0;
	}

	#copyright {
		display: flex;
		flex-flow: column;
	}

	footer a {
		color: #01b05b;
		text-decoration: none;
	}

	footer a:hover {
		color: #fdfdfd;
		text-decoration: underline;
	}

	footer :global(.fa-code) {
		color: #40e0d0;
	}

	footer :global(.fa-heart) {
		color: #01b05b;
	}

	.fa-code,
	.fa-heart {
		display: inline-block;
		height: 1em;
		overflow: visible;
		vertical-align: -0.125em;
	}

	.fa-code {
		width: 1.25em;
	}

	.fa-heart {
		width: 1em;
	}

	@media only screen and (max-width: 885px) {
		#footercontent {
			flex-flow: column;
		}
	}
</style>
