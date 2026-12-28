// xyOps Web App - Utils
// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

// xyOps loads these display helpers after the pixl-xyapp defaults.
var display_unit_formats;
var display_byte_units = ['byte', 'kibibyte', 'mebibyte', 'gibibyte', 'tebibyte'];
var display_duration_units = ['second', 'minute', 'hour', 'day', 'month', 'year'];
var display_duration_radices = [60, 60, 24, 30];

function get_display_unit_formats() {
	// Reuse formatters across table rows and dashboard updates. Rebuild them when locale preferences change.
	var user = window.app?.user;
	var preferences = JSON.stringify([!!user, user?.language, user?.region, user?.num_format]);
	if (display_unit_formats?.preferences === preferences) return display_unit_formats;
	
	// Some display helpers can run before login. Let Intl use browser defaults until then.
	var opts = user ? app.getDateOptions() : {};
	display_unit_formats = {
		preferences,
		locale: opts.locale,
		numberingSystem: opts.numberingSystem,
		units: {},
		lists: {}
	};
	return display_unit_formats;
}

function format_display_unit(amount, unit, width, formats = get_display_unit_formats()) {
	// Unit formatting supplies the labels, plural forms, spacing, and localized digits.
	var key = unit + ':' + width;
	var formatter = formats.units[key] ||= new Intl.NumberFormat(formats.locale, {
		style: 'unit',
		unit,
		unitDisplay: width,
		numberingSystem: formats.numberingSystem,
		useGrouping: false,
		maximumFractionDigits: 20
	});
	
	if (amount < 0) {
		// Some plural forms omit the number and its sign, such as the Arabic dual.
		var parts = formatter.formatToParts(amount);
		var text = parts.map( part => part.value ).join('');
		if (parts.some( part => part.type === 'minusSign' )) return text;
		
		var number_format = new Intl.NumberFormat(formats.locale, { numberingSystem: formats.numberingSystem });
		var sign = number_format.formatToParts(-1).filter( part => part.type !== 'integer' );
		return sign.map( part => part.value ).join('') + text;
	}
	
	return formatter.format(amount === 0 ? 0 : amount);
}

function format_display_bytes(bytes, precision, compact) {
	// Keep the existing binary scale and floor at each step. Precision is a multiplier (10 for tenths).
	bytes = Math.floor(bytes);
	precision = precision || 10;
	var unit = 0;
	
	// Compact charts scale negative values by magnitude, then restore the sign.
	var sign = (compact && bytes < 0) ? -1 : 1;
	bytes *= sign;
	
	while (bytes >= 1024 && unit < display_byte_units.length - 1) {
		bytes = Math.floor( (bytes / 1024) * precision ) / precision;
		unit++;
	}
	
	var formats = get_display_unit_formats();
	if (!unit && !compact) return format_display_unit(bytes, 'byte', 'long', formats);
	
	// Intl supplies the localized number. Use catalog templates for the byte symbols.
	var formatter = formats.binaryBytes ||= new Intl.NumberFormat(formats.locale, {
		numberingSystem: formats.numberingSystem,
		useGrouping: false,
		maximumFractionDigits: 20
	});
	var template = config.ui.labels.units.binary_bytes[display_byte_units[unit]];
	return substitute(template, { amount: formatter.format(bytes * sign) }, true);
}

function get_text_from_bytes(bytes, precision) {
	return format_display_bytes(bytes, precision, false);
}

function get_text_from_bytes_dash(bytes) {
	return format_display_bytes(bytes, 1, true);
}

function get_text_from_seconds(sec, abbrev, no_secondary) {
	// Keep the existing truncated values, with at most two adjacent duration units.
	sec = parseInt(sec, 10);
	var amount = Math.abs(sec);
	var unit = 0;
	var secondary = 0;
	
	while (unit < display_duration_radices.length && amount >= display_duration_radices[unit]) {
		var radix = display_duration_radices[unit];
		secondary = amount % radix;
		amount = Math.floor(amount / radix);
		unit++;
	}
	
	// Match the original 365-day year and its secondary 30-day month count.
	var days = Math.floor(Math.abs(sec) / 86400);
	if (days >= 365) {
		secondary = amount % 12;
		amount = Math.floor(days / 365);
		unit++;
	}
	
	var formats = get_display_unit_formats();
	var width = abbrev ? 'short' : 'long';
	var primary = format_display_unit(sec < 0 ? -amount : amount, display_duration_units[unit], width, formats);
	if (!secondary || no_secondary) return primary;
	
	var list = formats.lists[width] ||= new Intl.ListFormat(formats.locale, { type: 'unit', style: width });
	return list.format([ primary, format_display_unit(secondary, display_duration_units[unit - 1], width, formats) ]);
}

function get_text_from_seconds_round(sec, abbrev) {
	// Round before promoting to the next larger unit. The rounded variant stops at days.
	sec = Math.round(sec);
	var amount = Math.abs(sec);
	var unit = 0;
	while (unit < 3 && amount >= display_duration_radices[unit]) {
		amount = Math.round(amount / display_duration_radices[unit]);
		unit++;
	}
	
	// The existing dashboard flag selects the narrowest form the locale provides.
	var width = abbrev === 2 ? 'narrow' : (abbrev ? 'short' : 'long');
	return format_display_unit(sec < 0 ? -amount : amount, display_duration_units[unit], width, get_display_unit_formats());
}

function get_text_from_ms_round(ms, abbrev) {
	// Keep millisecond precision below one second. Above that, use the rounded seconds formatter.
	if (Math.abs(ms) >= 1000) return get_text_from_seconds_round(ms / 1000, abbrev);
	
	var width = abbrev === 2 ? 'narrow' : (abbrev ? 'short' : 'long');
	return format_display_unit(Number(ms), 'millisecond', width, get_display_unit_formats());
}

function get_pretty_int_list(arr, ranges, format = String) {
	// Format integer values and optionally collapse sequences into ranges.
	if (!arr || !arr.length) return '';
	if (arr.length == 1) return format(arr[0]);
	arr = deep_copy_object(arr).sort( function(a, b) { return a - b; } );
	if (!ranges) return get_pretty_str_list(arr.map(format));
	
	// Find ranges before formatting, so localized labels never need to be parsed.
	var groups = [];
	var group = [];
	for (var idx = 0, len = arr.length; idx < len; idx++) {
		var elem = arr[idx];
		if (!group.length || (elem == group[group.length - 1] + 1)) group.push(elem);
		else { groups.push(group); group = [elem]; }
	}
	if (group.length) groups.push(group);
	
	var items = [];
	var template = config.ui.labels.schedule.number_range;
	groups.forEach( function(group) {
		if (group.length < 3) items.push(...group.map(format));
		else {
			items.push( substitute(template, {
				first: format(group[0]),
				last: format(group[group.length - 1])
			}) );
		}
	} );
	
	return get_pretty_str_list(items);
}

function get_pretty_str_list(arr, serial_comma) {
	// Build one list, with a separate template for joining the final item.
	if (!arr || !arr.length) return '';
	if (arr.length == 1) return arr[0].toString();
	var labels = config.ui.labels.schedule;
	var template = serial_comma ? labels.list_last_comma : labels.list_last;
	return substitute( template, {
		list: arr.slice(0, -1).join(labels.list_separator),
		last: arr[arr.length - 1]
	} );
}

function format_ordinal(num, num_fmt) {
	// Keep the current English ordinal rules while formatting digits for the user.
	if (!num_fmt) {
		var date_opts = app.getDateOptions();
		num_fmt = new Intl.NumberFormat(date_opts.locale, { useGrouping: false, numberingSystem: date_opts.numberingSystem });
	}
	
	var category = 'other';
	if ((num % 100 < 11) || (num % 100 > 13)) {
		switch (num % 10) {
			case 1: category = 'one'; break;
			case 2: category = 'two'; break;
			case 3: category = 'few'; break;
		}
	}
	return substitute( config.ui.labels.schedule.ordinal[category], { number: num_fmt.format(num) } );
};

function summarize_event_timings(event) {
	// summarize all event triggers from event into human-readable string
	// separate schedule items and options
	var labels = config.ui.labels.schedule;
	var triggers = event.triggers.filter( function(trigger) { return trigger.enabled; } );
	var schedules = triggers.filter( function(trigger) { return !!(trigger.type || '').match(/^(schedule|interval|single|startup|magic|keyboard|activity)$/); } );
	var parts = (schedules.length == 1) ? [summarize_event_timing(schedules[0])] : schedules.map( summarize_event_timing );
	if (!parts.length) {
		if (find_object(triggers, { type: 'manual', enabled: true })) return labels.on_demand;
		else return labels.disabled;
	}
	var summary = get_pretty_str_list(parts, true);
	
	var opts = [];
	triggers.forEach( function(trigger) {
		switch (trigger.type) {
			case 'nth':
				if (trigger.every > 1) opts.push( substitute(labels.nth, { ordinal: format_ordinal(trigger.every) }) );
			break;
			case 'catchup':
			case 'range':
			case 'blackout':
			case 'delay':
			case 'precision':
			case 'quiet':
				opts.push(labels[trigger.type]);
			break;
			case 'plugin':
				var plugin = find_object( app.plugins, { id: trigger.plugin_id } );
				if (plugin) opts.push(plugin.title);
				else opts.push(labels.plugin);
			break;
		}
	} );
	var unique_opts = [...new Set(opts)];
	if (unique_opts.length) {
		summary = substitute( labels.with_options, { schedule: summary, options: unique_opts.join(labels.list_separator) } );
	}
	
	return summary;
}

function summarize_event_timing(trigger, idx) {
	// summarize event trigger into human-readable string
	var labels = config.ui.labels.schedule;
	switch (trigger.type) {
		case 'startup':
		case 'plugin':
		case 'magic':
		case 'keyboard':
		case 'activity':
			return labels[trigger.type];
	}
	
	if (trigger.type == 'single') {
		var text = app.formatDate(trigger.epoch, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
		return text;
	} // single shot
	
	if (trigger.type == 'interval') {
		return substitute( labels.interval, { duration: get_text_from_seconds(trigger.duration, false, false) } );
	}
	
	// years
	var year_str = '';
	var date_opts = app.getDateOptions({ timeZone: 'UTC' });
	var locale = date_opts.locale;
	var lang = (locale || '').split(/\-/)[0];
	var is_english = (lang == 'en');
	var numbering = date_opts.numberingSystem;
	
	function build_formatter(extra) {
		var opts = Object.assign({}, date_opts, extra);
		var loc = opts.locale;
		delete opts.locale;
		return new Intl.DateTimeFormat(loc, opts);
	}
	var month_fmt = build_formatter({ month: 'long' });
	var wday_fmt = build_formatter({ weekday: 'long' });
	var hour_fmt = build_formatter({ hour: 'numeric' });
	var hm_fmt = build_formatter({ hour: 'numeric', minute: '2-digit' });
	var num_fmt = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: numbering });
	var num2_fmt = new Intl.NumberFormat(locale, { useGrouping: false, numberingSystem: numbering, minimumIntegerDigits: 2 });
	
	function format_number(num, min_digits) {
		return (min_digits ? num2_fmt : num_fmt).format(num);
	}
	function format_month_name(num) {
		return month_fmt.format( new Date(Date.UTC(2020, num - 1, 1)) );
	}
	function format_weekday_name(num) {
		return wday_fmt.format( new Date(Date.UTC(2020, 7, 2 + Number(num))) );
	}
	function normalize_time_label(text) {
		if (!is_english) return text;
		return text.replace(/\s+/g, '').replace(/am|pm/i, function(m_all) { return m_all.toLowerCase(); });
	}
	function format_hour_name(num) {
		return normalize_time_label( hour_fmt.format( new Date(Date.UTC(2020, 0, 1, num, 0)) ) );
	}
	function format_time_name(hour, minute) {
		return normalize_time_label( hm_fmt.format( new Date(Date.UTC(2020, 0, 1, hour, minute)) ) );
	}
	function format_weekday_label(num) {
		var name = format_weekday_name(num);
		return is_english ? substitute(labels.weekday_plural, { weekday: name }) : name;
	}
	function format_month_day(num) {
		if (num < 0) {
			if (num == -1) return labels.last_day;
			return substitute( labels.nth_last_day, { ordinal: format_ordinal(Math.abs(num), num_fmt) } );
		}
		return format_ordinal(num, num_fmt);
	}
	function format_minute_label(num) {
		if (num == 0) return labels.top_of_hour;
		if (num == 30) return labels.half_hour;
		return substitute( labels.minute_offset, { minute: format_number(num, 2) } );
	}
	
	if (trigger.years && trigger.years.length) {
		year_str = get_pretty_int_list(trigger.years, true, (year) => format_number(year));
	}
	
	// months
	var mon_str = '';
	if (trigger.months && trigger.months.length) {
		mon_str = get_pretty_int_list(trigger.months, true, format_month_name);
	}
	
	// days
	var mday_str = '';
	if (trigger.days && trigger.days.length) {
		mday_str = get_pretty_int_list(trigger.days, true, format_month_day);
	}
	
	// weekdays	
	var wday_str = '';
	if (trigger.weekdays && trigger.weekdays.length) {
		var wdays = deep_copy_object(trigger.weekdays).sort( function(a, b) { return a - b; } );
		if ((wdays.length == 5) && (wdays[0] == 1) && (wdays[4] == 5)) {
			wday_str = labels.weekdays;
		}
		else {
			wday_str = get_pretty_int_list(wdays, true, format_weekday_label);
		}
	}
	
	// hours
	var hour_str = '';
	if (trigger.hours && trigger.hours.length) {
		hour_str = get_pretty_int_list(trigger.hours, true, format_hour_name);
	}
	
	// minutes
	var min_str = '';
	if (trigger.minutes && trigger.minutes.length) {
		var mins = deep_copy_object(trigger.minutes).sort( function(a, b) { return a - b; } );
		min_str = get_pretty_str_list( mins.map( function(min) { return format_minute_label(min); } ) );
	}
	
	// construct final string
	var groups = [];
	var mday_compressed = false;
	
	if (year_str) {
		groups.push( substitute(labels.in_year, { year: year_str }) );
		if (mon_str) groups.push( mon_str );
	}
	else if (mon_str) {
		// compress single month + single day
		if (trigger.months && trigger.months.length == 1 && trigger.days && trigger.days.length == 1) {
			groups.push( substitute(labels.on_month_day, { month: mon_str, day: mday_str }) );
			mday_compressed = true;
		}
		else {
			groups.push( substitute(labels.in_month, { month: mon_str }) );
		}
	}
	
	if (mday_str && !mday_compressed) {
		var template = (mon_str || wday_str) ? labels.on_day : labels.monthly_on_day;
		groups.push( substitute(template, { day: mday_str }) );
	}
	if (wday_str) groups.push( substitute(labels.on_weekday, { weekday: wday_str }) );
	
	var time_template = (mday_str || wday_str) ? labels.at_time : labels.daily_at_time;
	
	// compress single hour + single minute
	if (trigger.hours && trigger.hours.length == 1 && trigger.minutes && trigger.minutes.length == 1) {
		var new_str = format_time_name(trigger.hours[0], trigger.minutes[0]);
		groups.push( substitute(time_template, { time: new_str }) );
	}
	else {
		var min_added = false;
		if (hour_str) {
			groups.push( substitute(time_template, { time: hour_str }) );
		}
		else {
			// check for repeating minute pattern
			if (trigger.minutes && trigger.minutes.length) {
				var interval = detect_num_interval( trigger.minutes, 60 );
				if (interval) {
					if (trigger.minutes[0] > 0) {
						groups.push( substitute(labels.every_n_minutes_offset, {
							count: interval,
							minute: format_number(trigger.minutes[0], 2)
						}) );
					}
					else groups.push( substitute(labels.every_n_minutes, { count: interval }) );
					min_added = true;
				}
			}
			
			if (!min_added) {
				if (min_str) groups.push( labels.hourly );
			}
		}
		
		if (!min_added) {
			if (min_str) groups.push( substitute(labels.on_minute, { minute: min_str }) );
			else groups.push( labels.every_minute );
		}
	}
	
	var text = groups.join( (typeof(idx) != 'undefined') ? labels.part_separator : labels.list_separator );
	var output = text;
	if (!idx) output = text.substring(0, 1).toUpperCase() + text.substring(1, text.length);
	var timing_tz = trigger.timezone || app.config.tz;
	var user_tz = (app.user && app.user.timezone) ? app.user.timezone : Intl.DateTimeFormat().resolvedOptions().timeZone;
	if (timing_tz && user_tz && (timing_tz != user_tz)) {
		output = substitute( labels.with_timezone, { schedule: output, timezone: timing_tz } );
	}
	
	return output;
};

function detect_num_interval(arr, max) {
	// detect interval between array elements, return if found
	// all elements must have same interval between them
	if (arr.length < 2) return false;
	// if (arr[0] > 0) return false;
	
	var interval = arr[1] - arr[0];
	for (var idx = 1, len = arr.length; idx < len; idx++) {
		var temp = arr[idx] - arr[idx - 1];
		if (temp != interval) return false;
	}
	
	// if max is provided, final element + interval must equal max
	// if (max && (arr[arr.length - 1] + interval != max)) return false;
	if (max && ((arr[arr.length - 1] + interval) % max != arr[0])) return false;
	
	return interval;
};

// Crontab Parsing Tools
// by Joseph Huckaby, (c) 2015, BSD 3-Clause License

var cron_aliases = {
	jan: 1,
	feb: 2,
	mar: 3,
	apr: 4,
	may: 5,
	jun: 6,
	jul: 7,
	aug: 8,
	sep: 9,
	oct: 10,
	nov: 11,
	dec: 12,
	
	sun: 0,
	mon: 1,
	tue: 2,
	wed: 3,
	thu: 4,
	fri: 5,
	sat: 6
};
var cron_alias_re = new RegExp("\\b(" + hash_keys_to_array(cron_aliases).join('|') + ")\\b", "g");

function string_hash(str) {
	// DJB2 algorithm
	var hash = 5381, i = str.length;
	while (i) { hash = (hash * 33) ^ str.charCodeAt(--i); }
	return hash >>> 0;
};

function parse_crontab_part(trigger, raw, key, min, max, rand_seed) {
	// parse one crontab part, e.g. 1,2,3,5,20-25,30-35,59
	// can contain single number, and/or list and/or ranges and/or these things: */5 or 10-50/5
	if (raw == '*') { return; } // wildcard
	if (raw == 'h') {
		// unique value over accepted range, but locked to random seed
		// https://github.com/jhuckaby/Cronicle/issues/6
		raw = min + (string_hash(rand_seed) % ((max - min) + 1));
		raw = '' + raw;
	}
	if (!raw.match(/^[\w\-\,\/\*]+$/)) throw new Error( substitute(config.ui.errors.crontab_format_detail, { expression: raw }) );
	var values = {};
	var bits = raw.split(/\,/);
	
	for (var idx = 0, len = bits.length; idx < len; idx++) {
		var bit = bits[idx];
		if (bit.match(/^\d+$/)) {
			// simple number, easy
			values[bit] = 1;
		}
		else if (bit.match(/^(\d+)\-(\d+)$/)) {
			// simple range, e.g. 25-30
			var start = parseInt( RegExp.$1 );
			var end = parseInt( RegExp.$2 );
			for (var idy = start; idy <= end; idy++) { values[idy] = 1; }
		}
		else if (bit.match(/^\*\/(\d+)$/)) {
			// simple step interval, e.g. */5
			var step = parseInt( RegExp.$1 );
			var start = min;
			var end = max;
			for (var idy = start; idy <= end; idy += step) { values[idy] = 1; }
		}
		else if (bit.match(/^(\d+)\-(\d+)\/(\d+)$/)) {
			// range step inverval, e.g. 1-31/5
			var start = parseInt( RegExp.$1 );
			var end = parseInt( RegExp.$2 );
			var step = parseInt( RegExp.$3 );
			for (var idy = start; idy <= end; idy += step) { values[idy] = 1; }
		}
		else {
			throw new Error( substitute(config.ui.errors.crontab_part, { part: bit, expression: raw }) );
		}
	}
	
	// min max
	var to_add = {};
	var to_del = {};
	for (var value in values) {
		value = parseInt( value );
		if (value < min) {
			to_del[value] = 1;
			to_add[min] = 1;
		}
		else if (value > max) {
			to_del[value] = 1;
			value -= min;
			value = value % ((max - min) + 1); // max is inclusive
			value += min;
			to_add[value] = 1;
		}
	}
	for (var value in to_del) delete values[value];
	for (var value in to_add) values[value] = 1;
	
	// convert to sorted array
	var list = hash_keys_to_array(values);
	for (var idx = 0, len = list.length; idx < len; idx++) {
		list[idx] = parseInt( list[idx] );
	}
	list = list.sort( function(a, b) { return a - b; } );
	if (list.length) trigger[key] = list;
};

function parse_crontab(raw, rand_seed) {
	// parse standard crontab syntax, return trigger object
	// e.g. 1,2,3,5,20-25,30-35,59 23 31 12 * *
	// optional 6th element == years
	if (!rand_seed) rand_seed = get_unique_id();
	var trigger = {};
	
	// resolve all @shortcuts
	raw = trim(raw).toLowerCase();
	if (raw.match(/\@(yearly|annually)/)) raw = '0 0 1 1 *';
	else if (raw == '@monthly') raw = '0 0 1 * *';
	else if (raw == '@weekly') raw = '0 0 * * 0';
	else if (raw == '@daily') raw = '0 0 * * *';
	else if (raw == '@hourly') raw = '0 * * * *';
	
	// expand all month/wday aliases
	raw = raw.replace(cron_alias_re, function(m_all, m_g1) {
		return cron_aliases[m_g1];
	} );
	
	// at this point string should not contain any alpha characters or '@', except for 'h'
	if (raw.match(/([a-gi-z\@]+)/i)) throw new Error( substitute(config.ui.errors.crontab_keyword, { keyword: RegExp.$1 }) );
	
	// split into parts
	var parts = raw.split(/\s+/);
	if (parts.length > 6) throw new Error( substitute(config.ui.errors.crontab_format_detail, { expression: parts.slice(6).join(' ') }) );
	if (!parts[0].length) throw new Error(config.ui.errors.crontab_format);
	
	// parse each part
	if ((parts.length > 0) && parts[0].length) parse_crontab_part( trigger, parts[0], 'minutes', 0, 59, rand_seed );
	if ((parts.length > 1) && parts[1].length) parse_crontab_part( trigger, parts[1], 'hours', 0, 23, rand_seed );
	if ((parts.length > 2) && parts[2].length) parse_crontab_part( trigger, parts[2], 'days', 1, 31, rand_seed );
	if ((parts.length > 3) && parts[3].length) parse_crontab_part( trigger, parts[3], 'months', 1, 12, rand_seed );
	if ((parts.length > 4) && parts[4].length) parse_crontab_part( trigger, parts[4], 'weekdays', 0, 6, rand_seed );
	if ((parts.length > 5) && parts[5].length) parse_crontab_part( trigger, parts[5], 'years', 1970, 3000, rand_seed );
	
	return trigger;
};

function distance(a, b) {
	// get distance between two points in 2d space
	if ((a[0] == b[0]) && (a[1] == b[1])) return 0;
	return Math.sqrt( Math.pow(Math.abs(b[0] - a[0]), 2) + Math.pow(Math.abs(b[1] - a[1]), 2) );
};

function gen_workflow_id(prefix) {
	// generate short unique ID for workflow nodes
	return get_short_id(prefix, 7);
};

function interval_hits_per_minute(trigger, epoch) {
	// calculate when an interval should hit in the current minute (epoch)
	// return an array of second offsets, similar to precision.seconds
	// trigger: { start, duration }
	if (trigger.start > epoch) return []; // trigger starts in future
	
	var first_idx = Math.ceil((epoch - trigger.start) / trigger.duration);
	var first_hit = trigger.start + first_idx * trigger.duration;
	var hits = [];
	
	for (var t = first_hit; t < epoch + 60; t += trigger.duration) {
		if (t >= epoch) hits.push(t - epoch);
	}
	
	return hits;
};

function always_string(thing) {
	// convert thing to string -- if array, grab first element
	return Array.isArray(thing) ? String(thing[0]) : String(thing);
}

function renderMarkdownText(text, inline = false) {
	// Render user-authored Markdown without stripping comparisons or code samples.
	// Keep this scoped to text-only Markdown fields; other viewers allow HTML.
	if (text == null) return '';
	
	var options = { ...config.ui.marked_config };
	var renderer = Object.create(options.renderer || marked.defaults.renderer || new marked.Renderer());
	
	// Escape HTML tokens after Markdown parsing, so blockquotes, autolinks and
	// code spans retain their normal meaning.  Raw HTML blocks remain visible.
	renderer.html = function(html) {
		return encode_entities(html);
	};
	
	// Marked may emit unescaped text while inside inline <script>/<code> tags.
	// Escape brackets here too, preserving entities already produced by Marked.
	renderer.text = function(text) {
		return text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
	};
	
	// Use Marked's built-in URL filtering and attribute rendering for links and
	// images, without enabling its deprecated whole-document HTML sanitizer.
	// The existing app link renderer does not perform this URL filtering.
	var url_renderer = new marked.Renderer({ ...options, sanitize: true });
	renderer.link = function(href, title, text) {
		var html = url_renderer.link(href, title, text);
		
		// Preserve the app's external-link styling after the URL has been checked.
		if ((html != text) && href.match(/^\w+\:\/\//) && !text.match(/<.+>/)) {
			html = html.replace(/^<a /, '<a target="_blank" ')
				.replace(/<\/a>$/, '<i style="padding-left:3px" class="mdi mdi-open-in-new"></i></a>');
		}
		return html;
	};
	renderer.image = function(href, title, text) {
		return url_renderer.image(href, title, text);
	};
	
	// Inherit the configured checkbox and blocknote renderers without changing
	// global Marked defaults or sharing this renderer's options with other calls.
	options.renderer = renderer;
	return inline ? marked.parseInline(String(text), options) : marked.parse(String(text), options);
}

CodeMirror.defineMode("mustache", function(config, parserConfig) {
	// define custom mode for double-curly-brace "mustache" syntax to use as overlay
	var mustacheOverlay = {
		token: function(stream, state) {
			var ch;
			if (stream.match("{{")) {
				while ((ch = stream.next()) != null)
					if (ch == "}" && stream.next() == "}") {
						stream.eat("}");
						return "mustache";
					}
			}
			while (stream.next() != null && !stream.match("{{", false)) {}
			return null;
		}
	};
	return CodeMirror.overlayMode(CodeMirror.getMode(config, parserConfig.backdrop || "text/html"), mustacheOverlay);
});

$.fn.buttonize = function(sel) {
	// convenience buttonizer for jquery
	app.buttonize(this, sel);
};
