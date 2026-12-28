// xyOps API Layer - Extensions
// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

const fs = require('fs');
const Path = require('path');
const cp = require('child_process');
const os = require('os');
const async = require('async');
const Tools = require("pixl-tools");

class Extensions {
	
	api_ext(args, callback) {
		// route api request to named extension
		// e.g. /api/app/ext/pixlcore-xyext-test/mycommand
		var self = this;
		var req = args.request;
		
		var matches = req.url.match(/\bext\/([\w\-]+)/);
		if (!matches) return this.doError('api', 'request_invalid', { url: req.url }, callback);
		
		var ext_id = matches[1];
		var ext = Tools.findObject( this.extensions, { id: ext_id } );
		if (!ext) return this.doError('api', 'extension.unknown', { id: ext_id }, callback);
		if (!ext.obj?.handleRequest) return this.doError('api', 'extension.web_requests_unsupported', { id: ext_id }, callback);
		
		this.logExt(8, "Routing request to extension: " + req.url, { ext_id, req_id: args.id });
		ext.obj.handleRequest(args, callback);
	}
	
	api_create_extension(args, callback) {
		return this.applyExtOperation(args, 'install', callback);
	}
	
	api_update_extension(args, callback) {
		return this.applyExtOperation(args, 'install', callback);
	}
	
	api_delete_extension(args, callback) {
		return this.applyExtOperation(args, 'delete', callback);
	}
	
	applyExtOperation(args, operation, callback) {
		// install, upgrade or delete extension from the marketplace
		// must specify the marketplace ID here (i.e. OWNER/REPO)
		// The calling handler selects the operation.  Read its options from the body.
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		var ext_config = this.config.get('extensions') || {};
		if (!this.requireMaster(args, callback)) return;
		
		var is_delete = (operation === 'delete');
		var rules = { id: ['string', /^[\w.-]+\/[\w.-]+$/] };
		if (!is_delete) rules.version = ['string', /^v\d+\.\d+\.\d+$/];
		if (!this.requireParams(params, rules, callback)) return;
		if (!this.validateOptionalParams(params, { restart: 'boolean' }, callback)) return;
		
		var mkt_id = params.id;
		var ext_id = mkt_id.replace(/\W+/g, '-').toLowerCase();
		var pkg_id = '@' + mkt_id;
		var pkg_ver = is_delete ? '' : params.version.slice(1);
		
		this.loadSession(args, function (err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireAdmin(session, user, callback)) return;
			
			self.getMarketplaceMetadata( function(err, metadata) {
				if (err) return self.doError('ext', '' + err, callback);
				
				// make sure we have npm on the conductor server
				var npm_bin = Tools.findBinSync('npm');
				if (!npm_bin) return self.doError('ext', 'extension.npm_not_found', {}, callback);
				
				// only install supported extensions and versions
				var product = Tools.findObject( metadata.rows, { id: mkt_id } );
				if (!product || (product.type != 'extension')) {
					return self.doError('ext', 'extension.marketplace_not_found', { id: mkt_id }, callback);
				}
				if (!is_delete && !product.versions.includes(params.version)) {
					return self.doError('ext', 'extension.marketplace_version_not_found', { id: mkt_id, version: params.version }, callback);
				}
				
				// only one maint job allowed at a time
				if (self.findInternalJobs({ type: 'maint' }).length) {
					return self.doError('ext', 'maintenance_job_already_running', {}, callback);
				}
				
				// run in background (npm may be slow)
				self.logExt(4, is_delete ? `Deleting extension: ${pkg_id}` : `Installing extension: ${pkg_id}@${pkg_ver}` );
				
				// create base directory for npm to work in
				var ext_base_dir = Path.join( 'data', 'extensions' );
				if (!fs.existsSync(ext_base_dir)) {
					try { Tools.mkdirp.sync(ext_base_dir); }
					catch (err) { return self.doError('ext', 'extension.directory_create_failed', { error: String(err) }, callback); }
				}
				
				// load existing package.json file, or create new one
				var ext_pkg_file = Path.join( ext_base_dir, 'package.json' );
				var old_meta = Tools.copyHash( self.extMeta, true );
				var ext_pkg = self.extMeta;
				
				// update package.json file
				if (is_delete) delete ext_pkg.dependencies[ pkg_id ];
				else ext_pkg.dependencies[ pkg_id ] = pkg_ver;
				
				try { fs.writeFileSync( ext_pkg_file, JSON.stringify(ext_pkg, null, "\t") + "\n" ); }
				catch (err) {
					self.extMeta = old_meta;
					return self.doError('ext', 'extension.package_write_failed', { error: String(err) }, callback);
				}
				
				// send response so user isn't waiting
				callback({ code: 0 });
				
				// track install using internal job
				var title_key = is_delete ? 'extension_delete' : 'extension_install';
				var title = Tools.sub(self.config.getPath('ui.server.misc.job_titles.' + title_key), { id: mkt_id, version: pkg_ver }, true);
				var job = self.startInternalJob({ 
					title,
					username: user.username || user.id, 
					email: user.email || '', // for report
					type: 'maint'
				});
				
				var child_opts = {
					cwd: ext_base_dir,
					env: Object.assign( {}, self.cleanEnv() ),
					timeout: (ext_config.timeout || 300) * 1000
				};
				
				cp.exec( npm_bin + ' install --no-update-notifier --no-fund', child_opts, function(err, stdout, stderr) {
					// compose job report (details) for email
					var ui = self.config.getPath('ui.server.misc.extension_report');
					var headings = is_delete ? ui.removal : ui.installation;
					job.details = err ? headings.failed : headings.completed;
					
					job.details += Tools.sub(ui.extension_details, {
						extension: ext_id,
						marketplace: mkt_id,
						package: pkg_id,
						title: String(product.title)
					}, true);
					if (!is_delete) job.details += Tools.sub(ui.version, { version: pkg_ver }, true);
					job.details += Tools.sub(ui.publisher_details, {
						publisher: String(product.author),
						description: String(product.description)
					}, true);
					
					// error details
					if (err) {
						job.details += Tools.sub(ui.error_details, {
							error: String(err.message || err),
							code: err.code || 0,
							signal: err.signal || 0
						}, true);
						
						// restore extMeta
						self.extMeta = old_meta;
						
						// restore package.json file
						try { fs.writeFileSync( ext_pkg_file, JSON.stringify(old_meta, null, "\t") + "\n" ); }
						catch (err) {
							self.logError('ext', "Failed to restore extension package file: " + err);
						}
					}
					
					job.details += Tools.sub(ui.command_output, { output: String(stdout + stderr).trim() }, true);
					
					job.finish();
					
					if (!err) {
						// sync extensions to all peers on successful install
						self.masterSyncExtensions();
						
						// optionally restart conductor after short delay
						if (params.restart) setTimeout( function() {
							self.doMasterCommand( null, { commands: [ 'restart' ] } );
						}, 5000 );
					}
					
				}); // cp.exec
			} ); // getMarketplaceMetadata
		}); // loadSession
	}
	
}; // class

module.exports = Extensions;
