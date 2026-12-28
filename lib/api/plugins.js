// xyOps API Layer - Plugins
// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

const fs = require('fs');
const assert = require("assert");
const async = require('async');
const Tools = require("pixl-tools");

class Plugins {
	
	api_get_plugins(args, callback) {
		// get list of all plugins
		var self = this;
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			
			// return items and list header
			callback({
				code: 0,
				rows: self.plugins,
				list: { length: self.plugins.length }
			});
			
		} ); // loaded session
	}
	
	api_get_plugin(args, callback) {
		// get single plugin for editing
		var self = this;
		var params = Tools.mergeHashes( args.params, args.query );
		if (!this.requireMaster(args, callback)) return;
		
		if (!this.requireParams(params, {
			id: /^[a-z0-9_]+$/
		}, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			
			var plugin = Tools.findObject( self.plugins, { id: params.id } );
			if (!plugin) return self.doError('notfound', 'plugin.not_found', { id: params.id }, callback);
			
			// success, return item
			callback({ code: 0, plugin: plugin });
			
		} ); // loaded session
	}
	
	api_create_plugin(args, callback) {
		// add new plugin
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		// auto-generate unique ID if not specified
		if (!params.id) params.id = Tools.generateShortID('p');
		
		// make sure plugin has an enabled prop
		if (!('enabled' in params)) params.enabled = true;
		
		// do not allow marketplace plugins to set their own uid/gid props
		// (will fallback to default_plugin_credentials at spawn time)
		if (params.marketplace) {
			delete params.uid;
			delete params.gid;
		}
		
		if (!this.requireValidPluginData(params, true, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			if (!self.requirePrivilege(user, 'create_plugins', callback)) return;
			
			args.user = user;
			args.session = session;
			
			params.username = user.username || user.id;
			params.created = params.modified = Tools.timeNow(true);
			params.revision = 1;
			
			// plugin id must be unique
			if (Tools.findObject(self.plugins, { id: params.id })) {
				return self.doError('plugin', 'plugin.id_exists', { id: params.id }, callback);
			}
			
			self.logAPI(6, "Creating new plugin: " + params.title, params);
			
			self.storage.listPush( 'global/plugins', params, function(err) {
				if (err) {
					return self.doError('plugin', 'plugin.create_failed', { error: String(err) }, callback);
				}
				
				self.logAPI(6, "Successfully created plugin: " + params.title, params);
				self.logTransaction('plugin_create', params.title, self.getClientInfo(args, { plugin: params, keywords: [ params.id ] }));
				
				// add to in-memory cache
				self.plugins.push( Tools.copyHash(params, true) );
				
				// prep plugins
				self.prepPlugins();
				
				// send api response
				callback({ code: 0, plugin: params });
				
				// notify all users and servers
				self.doUserBroadcastAll('update', { plugins: self.plugins });
				self.doServerBroadcastAll('update', { 
					plugins: Tools.findObjects( self.plugins, { type: 'event' } ),
					commands: self.getCommandsWithSecrets()
				});
				
			} ); // listPush
		} ); // loadSession
	}
	
	api_update_plugin(args, callback) {
		// update existing plugin
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		if (!this.requireValidPluginData(params, false, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			if (!self.requirePrivilege(user, 'edit_plugins', callback)) return;
			
			args.user = user;
			args.session = session;
			
			var old_plugin = Tools.findObject( self.plugins, { id: params.id } );
			if (!old_plugin) return self.doError('api', 'plugin.not_found', { id: params.id }, callback);
			
			// do not allow marketplace plugins to set their own uid/gid props
			// (will fallback to default_plugin_credentials at spawn time)
			if (old_plugin.marketplace) {
				delete params.uid;
				delete params.gid;
			}
			
			// do not allow plugin type to be changed
			delete params.type;
			
			params.modified = Tools.timeNow(true);
			params.revision = "+1";
			
			self.logAPI(6, "Updating plugin: " + params.id, params);
			
			self.storage.listFindUpdate( 'global/plugins', { id: params.id }, params, function(err, plugin) {
				if (err) {
					return self.doError('plugin', 'plugin.update_failed', { error: String(err) }, callback);
				}
				
				self.logAPI(6, "Successfully updated plugin: " + plugin.title, params);
				self.logTransaction('plugin_update', plugin.title, self.getClientInfo(args, { plugin: plugin, keywords: [ params.id ] }));
				
				// update in-memory cache
				Tools.mergeHashInto( Tools.findObject( self.plugins, { id: params.id } ) || {}, plugin );
				
				// prep plugins
				self.prepPlugins();
				
				// send api response
				callback({ code: 0, plugin });
				
				// notify all users and servers
				self.doUserBroadcastAll('update', { plugins: self.plugins });
				self.doServerBroadcastAll('update', { 
					plugins: Tools.findObjects( self.plugins, { type: 'event' } ),
					commands: self.getCommandsWithSecrets()
				});
				
			} ); // listFindUpdate
		} ); // loadSession
	}
	
	api_test_monitor_plugin(args, callback) {
		// test existing monitor plugin
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		if (!this.requireParams(params, {
			id: /^[a-z0-9_]+$/,
			server: ['string', /^\w+$/]
		}, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			if (!self.requirePrivilege(user, 'edit_plugins', callback)) return;
			
			args.user = user;
			args.session = session;
			
			var plugin = Tools.findObject( self.plugins, { id: params.id, type: 'monitor' } );
			if (!plugin) return self.doError('api', 'monitor.plugin_not_found', { id: params.id }, callback);
			
			if (!Object.hasOwn(self.servers, params.server)) return self.doError('api', 'server.not_found', { id: params.server }, callback);
			var server = self.servers[ params.server ];
			
			if (!server?.info?.features?.testMonitorPlugin) {
				return self.doError('api', 'monitor.plugin_test_unsupported', {}, callback);
			}
			
			self.logAPI(5, "Testing remote monitor plugin", params);
			
			var timeout = 10;
			args._xy_remote_timer = setTimeout( function() {
				if (!callback) return; // sanity
				callback({ code: 0, result: self.getErrorMessage('monitor.plugin_test_timeout', { seconds: timeout }) });
				callback = null;
				delete args._xy_remote_timer;
				delete args._xy_finish;
			}, timeout * 1000 );
			
			args._xy_finish = function(data) {
				// called by handleMonitorPluginTestResult in comm.js
				if (!callback) return; // sanity
				if (args._xy_remote_timer) { 
					clearTimeout(args._xy_remote_timer); 
					delete args._xy_remote_timer; 
				}
				callback({ code: 0, ...data });
				callback = null;
				delete args._xy_finish;
			};
			
			self.doServerBroadcast( server.id, 'testMonitorPlugin', { plugin_id: plugin.id, request_id: args.id } );
		} ); // loadSession
	}
	
	api_test_scheduler_plugin(args, callback) {
		// test existing scheduler plugin
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		if (!this.requireParams(params, {
			id: /^[a-z0-9_]+$/
		}, callback)) return;
		
		if (!this.validateOptionalParams(params, {
			params: 'object',
			timezone: 'string',
			epoch: 'number'
		}, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			if (!self.requirePrivilege(user, 'edit_plugins', callback)) return;
			
			args.user = user;
			args.session = session;
			
			var plugin = Tools.findObject( self.plugins, { id: params.id, type: 'scheduler' } );
			if (!plugin) return self.doError('api', 'scheduler_plugin_not_found', { id: params.id }, callback);
			
			self.logAPI(5, "Testing scheduler plugin", params);
			
			// Round the supplied timestamp to its minute before formatting it in the selected timezone.
			var now = Math.floor((params.epoch ?? Tools.timeNow(true)) / 60) * 60;
			var date = new Date( now * 1000 );
			if (!Number.isFinite(date.getTime())) return self.doError('api', 'parameter.malformed', { field: 'epoch' }, callback);
			
			var tz = params.timezone || self.config.get('tz') || Intl.DateTimeFormat().resolvedOptions().timeZone;
			var days = { Sunday: 0, Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 };
			try {
				var formatter = new Intl.DateTimeFormat('en-US',
					{ year: 'numeric', month: '2-digit', day: 'numeric', weekday: 'long', hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone: tz }
				);
			}
			catch (err) { return self.doError('api', 'timezone_invalid', { timezone: tz }, callback); }
			
			var tzargs = {};
			formatter.formatToParts(date).forEach( function(part) {
				if (part.type == 'literal') return;
				if (part.type == 'weekday') tzargs[ part.type ] = days[ part.value ];
				else tzargs[ part.type ] = parseInt( part.value );
			} );
			
			// include reverse-month-day (rday): -1 is last day of month, -2 is 2nd-to-last day, etc.
			tzargs.rday = (tzargs.day - self.getLastDayInMonth( tzargs.year, tzargs.month )) - 1;
			
			// items: [{ plugin_id, params, timezone, dargs, now, job }]
			var items = [
				{
					plugin_id: plugin.id,
					params: params.params || {},
					timezone: tz,
					dargs: tzargs,
					now: now,
					job: {
						id: "1234567890",
						label: self.config.getPath('ui.server.misc.scheduler_plugin_test_job_label')
					}
				}
			];
			
			self.execSchedulerPlugin(plugin, items, false, function(resp) {
				// massage results for test API
				// resp: { code, description? data?, stdout?, stderr?, child_cmd? }
				if (resp.code) resp.err = true;
				resp.code = 0;
				callback(resp);
			});
			
		} ); // loadSession
	}
	
	api_delete_plugin(args, callback) {
		// delete existing plugin
		var self = this;
		if (!this.requirePost(args, callback)) return;
		
		var params = args.params;
		if (!this.requireMaster(args, callback)) return;
		
		if (!this.requireParams(params, {
			id: /^[a-z0-9_]+$/
		}, callback)) return;
		
		this.loadSession(args, function(err, session, user) {
			if (err) return self.doError('session', err.message, callback);
			if (!self.requireValidUser(session, user, callback)) return;
			if (!self.requirePrivilege(user, 'delete_plugins', callback)) return;
			
			args.user = user;
			args.session = session;
			
			self.logAPI(6, "Deleting plugin: " + params.id, params);
			
			self.storage.listFindDelete( 'global/plugins', { id: params.id }, function(err, plugin) {
				if (err) {
					return self.doError('plugin', 'plugin.delete_failed', { error: String(err) }, callback);
				}
				
				self.logAPI(6, "Successfully deleted plugin: " + plugin.title, plugin);
				self.logTransaction('plugin_delete', plugin.title, self.getClientInfo(args, { plugin: plugin, keywords: [ params.id ] }));
				
				// remove from in-memory cache
				Tools.deleteObject( self.plugins, { id: params.id } );
				
				// prep plugins
				self.prepPlugins();
				
				// send api response
				callback({ code: 0 });
				
				// notify all users and servers
				self.doUserBroadcastAll('update', { plugins: self.plugins });
				self.doServerBroadcastAll('update', { 
					plugins: Tools.findObjects( self.plugins, { type: 'event' } ),
					commands: self.getCommandsWithSecrets()
				});
				
			} ); // listFindDelete
		} ); // loadSession
	}
	
	requireValidPluginData(params, creating, callback) {
		// Create requires a title, type and command. Updates can be sparse and keep the saved type.
		var flag = [/^(boolean|number)$/, /^(true|false|0|1)$/];
		var required = { id: ['string', /^[a-z0-9_]+$/] };
		var optional = {
			icon: 'string',
			notes: 'string',
			script: 'string',
			enabled: flag,
			quick: flag,
			sudo: flag,
			runner: flag,
			uid: [/^(number|string)$/],
			gid: [/^(number|string)$/],
			kill: ['string', /^(?:none|parent|all)?$/],
			format: ['string', /^(?:text|json|xml)?$/],
			groups: 'array',
			params: 'array'
		};
		Object.assign(creating ? required : optional, { title: ['string', /\S/], command: ['string', /\S/] });
		if (creating) required.type = ['string', /^(event|monitor|action|scheduler)$/];
		
		// Check optional text types before requireParams inspects icons and cleans notes.
		if (!this.validateOptionalParams(params, optional, callback)) return false;
		if (!this.requireParams(params, required, callback)) return false;
		if (params.groups?.some( group => (typeof(group) != 'string') || !/^[a-z0-9_]+$/.test(group) )) {
			return this.doError('api', 'groups_invalid_ids', {}, callback);
		}
		
		var ids = {};
		
		if (params.params) {
			for (var idx = 0, len = params.params.length; idx < len; idx++) {
				var param = params.params[idx];
				if (!Tools.isaHash(param)) return this.doError('api', 'plugin_parameter.not_object', { index: idx + 1 }, callback);
				var parameter = (typeof(param.id) == 'string') ? param.id : this.config.getPath('ui.server.misc.not_available_short');
				
				if (typeof(param.id) != 'string') return this.doError('api', 'plugin_parameter.id_not_string', { parameter }, callback);
				if (!param.id.match(/^[\w\-\.]+$/)) return this.doError('api', 'plugin_parameter.id_characters_invalid', { parameter }, callback);
				if (!param.id.match(/^[A-Za-z_]/)) return this.doError('api', 'plugin_parameter.id_start_invalid', { parameter }, callback);
				if (param.id.match(Tools.MATCH_BAD_KEY)) return this.doError('api', 'plugin_parameter.id_invalid', { parameter }, callback);
				
				if (param.id.replace(/^_xy_override_/, '').match(Tools.MATCH_BAD_KEY)) return this.doError('api', 'plugin_parameter.id_invalid', { parameter }, callback);
				if (this.isReservedJobOverrideKey(param.id)) {
					return this.doError('api', 'plugin_parameter.id_reserved', { parameter }, callback);
				}
				
				if (ids[param.id]) return this.doError('api', 'plugin_parameter.id_duplicate', { parameter }, callback);
				ids[param.id] = 1;
				
				if (typeof(param.type) != 'string') return this.doError('api', 'plugin_parameter.type_not_string', { parameter }, callback);
				if (!this.config.getPath('ui.control_type_labels.' + param.type)) return this.doError('api', 'plugin_parameter.type_invalid', { parameter }, callback);
				
				if (!param.title) return this.doError('api', 'plugin_parameter.title_required', { parameter }, callback);
				if (typeof(param.title) != 'string') return this.doError('api', 'plugin_parameter.title_not_string', { parameter }, callback);
				if (param.title.match(/[<>]/)) return this.doError('api', 'plugin_parameter.title_invalid', { parameter }, callback);
				
				if (!this.validateOptionalParams(param, { caption: 'string', regex: 'string' }, callback)) return false;
				if (param.caption && param.caption.match(/[<>]/)) return this.doError('api', 'plugin_parameter.caption_invalid', { parameter }, callback);
				
				if (param.type == 'toolset') {
					if (!this.requireValidToolsetData(param, params.params, callback)) return false;
				}
				else if ((param.type == 'text') && param.variant) {
					if (!Tools.findObject( this.config.getPath('ui.text_field_variants'), { id: param.variant } )) {
						return this.doError('api', 'plugin_parameter.text_variant_invalid', { parameter }, callback);
					}
				}
				
				// Value-bearing parameter types use the same schema as toolset fields.
				// Other types, such as group, bucket, system and toolset, intentionally
				// store their configuration in different properties and have no value.
				if (param.type.match(/^(checkbox|code|hidden|json|select|text|textarea)$/)) {
					if (!('value' in param)) return this.doError('api', 'plugin_parameter.value_required', { parameter }, callback);
					
					if (param.type == 'checkbox') {
						if ((typeof(param.value) != 'boolean') && (param.value !== 1) && (param.value !== 0)) {
							return this.doError('api', 'plugin_parameter.checkbox_value_invalid', { parameter }, callback);
						}
					}
					else if (param.type == 'json') {
						if (typeof(param.value) != 'object') return this.doError('api', 'plugin_parameter.json_value_invalid', { parameter }, callback);
					}
					else if ((param.type == 'text') && (param.variant == 'number')) {
						if ((typeof(param.value) != 'number') && (param.value !== null)) {
							return this.doError('api', 'plugin_parameter.numeric_value_invalid', { parameter }, callback);
						}
					}
					else if (typeof(param.value) != 'string') {
						return this.doError('api', 'plugin_parameter.value_not_string', { parameter }, callback);
					}
				}
				
				if (param.regex) try { new RegExp(param.regex); }
				catch (err) { return this.doError('api', 'plugin_parameter.regex_invalid', { parameter, error: String(err) }, callback); }
			}
		} // params.params
		
		return true;
	}
	
	requireValidToolsetData(param, params, callback) {
		// ensure toolset data is properly formatted
		var self = this;
		var data = param.data;
		
		if (!Tools.isaHash(data)) return this.doError('api', 'toolset.data_not_object', {}, callback);
		if (!Array.isArray(data.tools)) return this.doError('api', 'toolset.tools_not_array', {}, callback);
		if (!data.tools.length) return this.doError('api', 'toolset.tools_required', {}, callback);
		
		var is_valid = true;
		var err_msg = "";
		var ids = {};
		
		data.tools.forEach( function(tool, idx) {
			if (!is_valid) return;
			if (!Tools.isaHash(tool)) { err_msg = self.getErrorMessage('toolset_tool.not_object', { index: idx + 1 }); is_valid = false; return; }
			
			// id
			if (!tool.id) { err_msg = self.getErrorMessage('toolset_tool.id_required', { index: idx + 1 }); is_valid = false; return; }
			if (typeof(tool.id) != 'string') { err_msg = self.getErrorMessage('toolset_tool.id_not_string', { index: idx + 1 }); is_valid = false; return; }
			if (!tool.id.match(/^[\w\-\.]+$/)) { err_msg = self.getErrorMessage('toolset_tool.id_characters_invalid', { tool: tool.id }); is_valid = false; return; }
			if (!tool.id.match(/^[A-Za-z_]/)) { err_msg = self.getErrorMessage('toolset_tool.id_start_invalid', { tool: tool.id }); is_valid = false; return; }
			if (tool.id.match(Tools.MATCH_BAD_KEY)) { err_msg = self.getErrorMessage('toolset_tool.id_reserved', { tool: tool.id }); is_valid = false; return; }
			
			if (tool.id.replace(/^_xy_override_/, '').match(Tools.MATCH_BAD_KEY)) { err_msg = self.getErrorMessage('toolset_tool.id_reserved', { tool: tool.id }); is_valid = false; return; }
			if (self.isReservedJobOverrideKey(tool.id)) {
				err_msg = self.getErrorMessage('toolset_tool.id_reserved', { tool: tool.id }); is_valid = false; return;
			}
			
			if (ids[tool.id]) { err_msg = self.getErrorMessage('toolset_tool.id_duplicate', { tool: tool.id }); is_valid = false; return; }
			ids[tool.id] = 1;
			
			// title
			if (!tool.title || !tool.title.length) { err_msg = self.getErrorMessage('toolset_tool.title_required', { tool: tool.id }); is_valid = false; return; }
			if (typeof(tool.title) != 'string') { err_msg = self.getErrorMessage('toolset_tool.title_not_string', { tool: tool.id }); is_valid = false; return; }
			if (tool.title.match(/[<>]/)) { err_msg = self.getErrorMessage('toolset_tool.title_invalid', { tool: tool.id }); is_valid = false; return; }
			
			// description
			if ('description' in tool) {
				if (typeof(tool.description) != 'string') { err_msg = self.getErrorMessage('toolset_tool.description_not_string', { tool: tool.id }); is_valid = false; return; }
				if (tool.description.match(/[<>]/)) { err_msg = self.getErrorMessage('toolset_tool.description_invalid', { tool: tool.id }); is_valid = false; return; }
			}
			
			// fields
			if (!tool.fields) tool.fields = [];
			if (!Array.isArray(tool.fields)) { err_msg = self.getErrorMessage('toolset_tool.fields_not_array', { tool: tool.id }); is_valid = false; return; }
			
			var fids = {};
			
			tool.fields.forEach( function(field, idx) {
				if (!is_valid) return;
				if (!Tools.isaHash(field)) { err_msg = self.getErrorMessage('toolset_field.not_object', { index: idx + 1, tool: tool.id }); is_valid = false; return; }
				
				// id
				if (!field.id) { err_msg = self.getErrorMessage('toolset_field.id_required', { index: idx + 1, tool: tool.id }); is_valid = false; return; }
				if (typeof(field.id) != 'string') { err_msg = self.getErrorMessage('toolset_field.id_not_string', { index: idx + 1, tool: tool.id }); is_valid = false; return; }
				if (!field.id.match(/^[\w\-\.]+$/)) { err_msg = self.getErrorMessage('toolset_field.id_characters_invalid', { index: idx + 1, tool: tool.id }); is_valid = false; return; }
				
				if (field.id.match(Tools.MATCH_BAD_KEY)) { err_msg = self.getErrorMessage('toolset_field.id_reserved', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (field.id.replace(/^_xy_override_/, '').match(Tools.MATCH_BAD_KEY)) { err_msg = self.getErrorMessage('toolset_field.id_reserved', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (self.isReservedJobOverrideKey(field.id)) {
					err_msg = self.getErrorMessage('toolset_field.id_reserved', { tool: tool.id, field: field.id }); is_valid = false; return;
				}
				
				if (field.id == param.id) { err_msg = self.getErrorMessage('toolset_field.id_matches_parameter', { tool: tool.id, field: field.id }); is_valid = false; return; }
				
				if (fids[field.id]) { err_msg = self.getErrorMessage('toolset_field.id_duplicate', { tool: tool.id, field: field.id }); is_valid = false; return; }
				fids[field.id] = 1;
				
				if (Tools.findObject(params, { id: field.id })) { err_msg = self.getErrorMessage('toolset_field.id_in_use', { tool: tool.id, field: field.id }); is_valid = false; return; }
				
				// title
				if (!field.title || !field.title.length) { err_msg = self.getErrorMessage('toolset_field.title_required', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (typeof(field.title) != 'string') { err_msg = self.getErrorMessage('toolset_field.title_not_string', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (field.title.match(/[<>]/)) { err_msg = self.getErrorMessage('toolset_field.title_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				
				// type
				if (!field.type || !field.type.length) { err_msg = self.getErrorMessage('toolset_field.type_required', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (typeof(field.type) != 'string') { err_msg = self.getErrorMessage('toolset_field.type_not_string', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (!field.type.match(/^(checkbox|code|json|hidden|select|text|textarea)$/)) { err_msg = self.getErrorMessage('toolset_field.type_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				
				// variant
				if ((field.type == 'text') && field.variant) {
					if (typeof(field.variant) != 'string') { err_msg = self.getErrorMessage('toolset_field.variant_not_string', { tool: tool.id, field: field.id }); is_valid = false; return; }
					
					if (!Tools.findObject( self.config.getPath('ui.text_field_variants'), { id: field.variant } )) {
						err_msg = self.getErrorMessage('toolset_field.variant_invalid', { tool: tool.id, field: field.id }); is_valid = false; return;
					}
				}
				
				// caption
				if ('caption' in field) {
					if (typeof(field.caption) != 'string') { err_msg = self.getErrorMessage('toolset_field.caption_not_string', { tool: tool.id, field: field.id }); is_valid = false; return; }
					if (field.caption.match(/[<>]/)) { err_msg = self.getErrorMessage('toolset_field.caption_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				}
				
				// value
				if (!('value' in field)) { err_msg = self.getErrorMessage('toolset_field.value_required', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (field.type == 'checkbox') {
					if (typeof(field.value) != 'boolean') { err_msg = self.getErrorMessage('toolset_field.checkbox_value_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				}
				else if (field.type == 'json') {
					if (typeof(field.value) != 'object') { err_msg = self.getErrorMessage('toolset_field.json_value_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				}
				else if ((field.type == 'text') && (field.variant == 'number')) {
					if ((typeof(field.value) != 'number') && (field.value !== null)) { 
						err_msg = self.getErrorMessage('toolset_field.numeric_value_invalid', { tool: tool.id, field: field.id });
						is_valid = false; 
						return; 
					}
				}
				else {
					if (typeof(field.value) != 'string') { err_msg = self.getErrorMessage('toolset_field.text_value_invalid', { tool: tool.id, field: field.id }); is_valid = false; return; }
				}
				
				// regex
				if (('regex' in field) && (typeof(field.regex) != 'string')) { err_msg = self.getErrorMessage('toolset_field.regex_not_string', { tool: tool.id, field: field.id }); is_valid = false; return; }
				if (field.regex) try { new RegExp(field.regex); }
				catch (err) { err_msg = self.getErrorMessage('toolset_field.regex_invalid', { tool: tool.id, field: field.id, error: String(err) }); is_valid = false; return; }
			}); // foreach field
		} ); // foreach tool
		
		if (!is_valid) return this.doError('api', err_msg, callback);
		else return true;
	}
	
}; // class Plugins

module.exports = Plugins;
